import "server-only";
import { z } from "zod";
import type { Merchant, PointsType } from "@/generated/prisma/client";
import { db } from "./db";
import { AppError } from "./errors";
import { fmtDate, pointsToPaise } from "./format";
import { purchaseLabel } from "./points";
import { addDays, istDate, istStart } from "./time";

export const PERIODS = { today: "Today", week: "This week", month: "This month", last_month: "Last month", all: "All time", custom: "Custom dates" } as const;
export const GROUPS = { day: "Day", week: "Week", month: "Month" } as const;
export type Group = keyof typeof GROUPS;

export const NO_PLACE = "-";
export const NO_PLACE_LABEL = "Location not shared";

const day = z.string().refine((s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(istStart(s).getTime()) && istDate(istStart(s)) === s).optional().catch(undefined);
const Filter = z.object({
  period: z.enum(Object.keys(PERIODS) as [keyof typeof PERIODS]).catch("month"),
  group: z.enum(Object.keys(GROUPS) as [Group]).catch("day"),
  /** A product or a purchase QR. Empty: everything */
  item: z.string().max(60).catch(""),
  /** Where the points were collected. Empty: everywhere. NO_PLACE: location not shared */
  place: z.string().max(120).catch(""),
  from: day,
  to: day,
});
export type ReportFilter = z.infer<typeof Filter>;

/** Anything unreadable falls back to a default, so an old link still opens. */
export function reportFilter(q: Record<string, unknown>): ReportFilter {
  const f = Filter.parse(q);
  return f.from && f.to && f.from > f.to ? { ...f, from: f.to, to: f.from } : f;
}

const plus = (ymd: string, days: number) => istDate(addDays(istStart(ymd), days));

/** The first day of the day, week (from Monday) or month that a date falls in. */
export function bucketOf(ymd: string, group: Group) {
  if (group === "month") return `${ymd.slice(0, 8)}01`;
  if (group === "week") return plus(ymd, -((new Date(`${ymd}T00:00:00Z`).getUTCDay() + 6) % 7));
  return ymd;
}

const monthFmt = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "Asia/Kolkata" });
const bucketLabel = (start: string, group: Group) =>
  group === "month" ? monthFmt.format(istStart(start)) : group === "week" ? `${fmtDate(istStart(start))} to ${fmtDate(istStart(plus(start, 6)))}` : fmtDate(istStart(start));

/** First and last day, both included. Undefined: no limit on that side. */
export function reportRange(f: ReportFilter, now = new Date()): { from?: string; to?: string } {
  const today = istDate(now);
  switch (f.period) {
    case "all": return {};
    case "custom": return { from: f.from, to: f.to };
    case "last_month": { const to = plus(bucketOf(today, "month"), -1); return { from: bucketOf(to, "month"), to }; }
    default: return { from: bucketOf(today, f.period === "today" ? "day" : f.period), to: today };
  }
}

function rangeLabel({ from, to }: { from?: string; to?: string }) {
  const d = (s: string) => fmtDate(istStart(s));
  if (from && to) return from === to ? d(from) : `${d(from)} to ${d(to)}`;
  return from ? `From ${d(from)}` : to ? `Up to ${d(to)}` : "All time";
}

type Part = { item: string; points: number };
type Entry = { walletId: string; type: PointsType; points: number; expiresAt: Date | null; redemptionId: string | null; item: string };

/** Points that came from no product or QR: birthday bonuses, and purchase QR codes since deleted. */
const OTHER = "";

/** Points are traced by item and place together, so that money can be counted under either. */
const source = (item: string, place: string | null | undefined) => `${item}\n${place ?? ""}`;
function sourceOf(key: string) {
  const [item, place = ""] = key.split("\n");
  return { item, place };
}

/**
 * Which items' points paid for each redemption. The wallet does not store this, so the ledger is replayed
 * in the order the wallet spends: soonest expiry first, then oldest. Entries must be oldest first.
 */
export function traceSpending(entries: Entry[]) {
  const wallets = new Map<string, { expires: number; parts: Part[] }[]>();
  const spent = new Map<string, Part[]>();
  for (const e of entries) {
    const lots = wallets.get(e.walletId) ?? [];
    wallets.set(e.walletId, lots);
    if (e.points > 0) {
      // Points given back belong to the items they first came from.
      const parts = (e.type === "REFUND" && e.redemptionId && spent.get(e.redemptionId)) || [{ item: e.item, points: e.points }];
      lots.push({ expires: e.expiresAt?.getTime() ?? Infinity, parts: parts.map((p) => ({ ...p })) });
      lots.sort((a, b) => (a.expires === b.expires ? 0 : a.expires - b.expires));
      continue;
    }
    let left = -e.points;
    const used = new Map<string, number>();
    while (left > 0 && lots.length) {
      const part = lots[0].parts[0];
      if (!part) { lots.shift(); continue; }
      const take = Math.min(left, part.points);
      used.set(part.item, (used.get(part.item) ?? 0) + take);
      left -= take;
      part.points -= take;
      if (!part.points) lots[0].parts.shift();
    }
    if (left > 0) used.set(OTHER, (used.get(OTHER) ?? 0) + left);
    if (e.type === "REDEEM" && e.redemptionId) spent.set(e.redemptionId, [...used].map(([item, points]) => ({ item, points })));
  }
  return spent;
}

/** Splits an amount in proportion to points, so that the shares always add up to the amount. */
export function splitPaise(paise: number, parts: Part[]) {
  const total = parts.reduce((s, p) => s + p.points, 0);
  let points = 0, given = 0;
  return parts.map((p) => {
    points += p.points;
    const share = Math.round((paise * points) / total) - given;
    given += share;
    return { ...p, paise: share };
  });
}

const blank = () => ({ coupons: 0, given: 0, redeemed: 0, paise: 0 });
export type Totals = ReturnType<typeof blank>;

/** Products (or purchase QR codes) that the report can be narrowed to. */
export async function reportItems(merchantId: string) {
  const [products, qrs] = await Promise.all([
    db.product.findMany({ where: { merchantId }, select: { id: true, name: true, archivedAt: true }, orderBy: { name: "asc" } }),
    db.purchaseQr.findMany({ where: { merchantId }, select: { id: true, name: true, amountPaise: true }, orderBy: { amountPaise: "asc" } }),
  ]);
  return [...products.map((p) => ({ id: p.id, name: p.archivedAt ? `${p.name} (removed)` : p.name })), ...qrs.map((q) => ({ id: q.id, name: purchaseLabel(q) }))];
}

/** Towns that the report can be narrowed to. */
export async function reportPlaces(merchantId: string) {
  const rows = await db.pointsEntry.findMany({ where: { wallet: { merchantId }, place: { not: null } }, select: { place: true }, distinct: ["place"], orderBy: { place: "asc" } });
  return rows.map((r) => r.place!);
}

export async function moneyReport(m: Pick<Merchant, "id" | "name" | "conversionPoints" | "conversionPaise">, f: ReportFilter) {
  const items = await reportItems(m.id);
  if (f.item && !items.some((i) => i.id === f.item)) throw new AppError("not_found", "This product is not in your shop.", 404);
  if (f.place && f.place !== NO_PLACE && !(await reportPlaces(m.id)).includes(f.place)) throw new AppError("not_found", "No scans from this place.", 404);

  const range = reportRange(f);
  const start = range.from ? istStart(range.from) : undefined;
  const end = range.to ? addDays(istStart(range.to), 1) : undefined;
  const inRange = (d: Date) => (!start || d >= start) && (!end || d < end);
  const when = start || end ? { ...(start && { gte: start }), ...(end && { lt: end }) } : undefined;

  const [codes, ledger, redemptions] = await Promise.all([
    db.qrCode.findMany({ where: { merchantId: m.id, usedAt: { not: null } }, select: { id: true, productId: true, usedAt: true } }),
    // From the first entry even for a short period: earlier spending decides which points are left.
    db.pointsEntry.findMany({
      where: { wallet: { merchantId: m.id }, ...(end && { createdAt: { lt: end } }) },
      select: { walletId: true, type: true, points: true, expiresAt: true, redemptionId: true, purchaseQrId: true, dedupeKey: true, place: true, createdAt: true },
      orderBy: { createdAt: "asc" },
    }),
    db.redemption.findMany({
      where: { merchantId: m.id, OR: [{ status: "COMPLETED", completedAt: when }, { status: "REQUESTED", createdAt: when }] },
      include: { wallet: { include: { customer: true } }, staff: true }, orderBy: { completedAt: "desc" },
    }),
  ]);

  const productOf = new Map(codes.map((c) => [c.id, c.productId]));
  const placeOf = new Map<string, string | null>();
  const entries = ledger.map((e) => {
    const key = e.dedupeKey?.split(":") ?? [];
    if (key[0] === "qr") placeOf.set(key[1], e.place);
    return { ...e, item: source(e.purchaseQrId ?? (key[0] === "qr" ? productOf.get(key[1]) : undefined) ?? OTHER, e.place) };
  });
  const spent = traceSpending(entries);

  const total = blank();
  const byBucket = new Map<string, Totals>();
  const byItem = new Map<string, Totals>();
  const byPlace = new Map<string, Totals>();
  const wantedPlace = f.place === NO_PLACE ? "" : f.place;
  const wanted = (key: string) => {
    const s = sourceOf(key);
    return (!f.item || f.item === s.item) && (!f.place || wantedPlace === s.place);
  };
  const add = (at: Date, key: string, n: Partial<Totals>) => {
    const { item, place } = sourceOf(key);
    const b = bucketOf(istDate(at), f.group);
    if (!byBucket.has(b)) byBucket.set(b, blank());
    if (!byItem.has(item)) byItem.set(item, blank());
    if (!byPlace.has(place)) byPlace.set(place, blank());
    for (const t of [total, byBucket.get(b)!, byItem.get(item)!, byPlace.get(place)!]) for (const k of Object.keys(n) as (keyof Totals)[]) t[k] += n[k]!;
  };

  for (const c of codes) {
    const key = source(c.productId, placeOf.get(c.id));
    if (wanted(key) && inRange(c.usedAt!)) add(c.usedAt!, key, { coupons: 1 });
  }
  const customers = new Set<string>();
  for (const e of entries) {
    if ((e.type !== "EARN" && e.type !== "BONUS") || !wanted(e.item) || !inRange(e.createdAt)) continue;
    add(e.createdAt, e.item, { given: e.points, coupons: e.dedupeKey?.startsWith("purchase:") ? 1 : 0 });
    if (e.type === "EARN") customers.add(e.walletId);
  }

  const kinds = { DISCOUNT: 0, CASHBACK: 0, UPI: 0 };
  const waiting = { count: 0, paise: 0 };
  const rows: { at: Date; name: string | null; phone: string; kind: keyof typeof kinds; points: number; paise: number; staff: string | null; upiId: string | null; note: string | null }[] = [];
  for (const r of redemptions) {
    const shares = splitPaise(r.valuePaise, spent.get(r.id) ?? [{ item: OTHER, points: r.points }]).filter((s) => wanted(s.item));
    if (!shares.length) continue;
    const paise = shares.reduce((s, x) => s + x.paise, 0);
    if (r.status === "REQUESTED") { waiting.count++; waiting.paise += paise; continue; }
    for (const s of shares) add(r.completedAt!, s.item, { redeemed: s.points, paise: s.paise });
    kinds[r.kind] += paise;
    rows.push({
      at: r.completedAt!, name: r.wallet.customer.name, phone: r.wallet.customer.phone, kind: r.kind, points: shares.reduce((s, x) => s + x.points, 0),
      paise, staff: r.staff?.name ?? null, upiId: r.upiId, note: r.note,
    });
  }

  const names = new Map(items.map((i) => [i.id, i.name]));
  return {
    shop: m.name, filter: f, period: rangeLabel(range), item: f.item ? names.get(f.item)! : null, place: f.place === NO_PLACE ? NO_PLACE_LABEL : f.place || null, madeAt: new Date(),
    total, customers: customers.size, givenPaise: pointsToPaise(total.given, m), kinds, waiting, redemptions: rows,
    byPeriod: [...byBucket].sort(([a], [b]) => (a < b ? 1 : -1)).map(([start, t]) => ({ label: bucketLabel(start, f.group), ...t })),
    byItem: [...byItem].map(([id, t]) => ({ label: names.get(id) ?? "Bonus and other points", ...t })).sort((a, b) => b.paise - a.paise || b.coupons - a.coupons),
    byPlace: [...byPlace].map(([place, t]) => ({ label: place || NO_PLACE_LABEL, ...t })).sort((a, b) => b.coupons - a.coupons || b.paise - a.paise),
  };
}
export type MoneyReport = Awaited<ReturnType<typeof moneyReport>>;
