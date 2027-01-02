import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { addDays, istStart } from "./time";

export type Period = "day" | "week" | "month";
export type Point = { date: string; scans: number; issued: number; redeemed: number };

const RANGE: Record<Period, string> = { day: "29 days", week: "11 weeks", month: "11 months" };

/** Every bucket in the range, including the empty ones, in Indian time. */
export async function series(merchantId: string, period: Period): Promise<Point[]> {
  const unit = Prisma.raw(`'${period}'`);
  const range = Prisma.raw(`interval '${RANGE[period]}'`);
  const step = Prisma.raw(`interval '1 ${period}'`);
  // Timestamps are stored as UTC without a zone.
  const bucket = (col: string) => Prisma.raw(`date_trunc('${period}', ${col} AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata')`);
  const rows = await db.$queryRaw<{ date: string; scans: number; issued: number; redeemed: number }[]>`
    WITH b AS (
      SELECT generate_series(
        date_trunc(${unit}, now() AT TIME ZONE 'Asia/Kolkata') - ${range},
        date_trunc(${unit}, now() AT TIME ZONE 'Asia/Kolkata'), ${step}) AS t
    ), s AS (
      SELECT ${bucket(`"usedAt"`)} AS t, count(*) AS n FROM "QrCode"
      WHERE "merchantId" = ${merchantId} AND "usedAt" IS NOT NULL GROUP BY 1
    ), p AS (
      SELECT ${bucket(`e."createdAt"`)} AS t,
        sum(e."points") FILTER (WHERE e."type" IN ('EARN','BONUS')) AS issued,
        greatest(-sum(e."points") FILTER (WHERE e."type" IN ('REDEEM','REFUND')), 0) AS redeemed
      FROM "PointsEntry" e JOIN "Wallet" w ON w."id" = e."walletId"
      WHERE w."merchantId" = ${merchantId} GROUP BY 1
    )
    SELECT to_char(b.t, 'YYYY-MM-DD') AS date, coalesce(s.n, 0)::int AS scans,
      coalesce(p.issued, 0)::int AS issued, coalesce(p.redeemed, 0)::int AS redeemed
    FROM b LEFT JOIN s ON s.t = b.t LEFT JOIN p ON p.t = b.t ORDER BY b.t`;
  return rows;
}

export async function overview(merchantId: string) {
  const [byStatus, points, topProducts, topCustomers] = await Promise.all([
    db.qrCode.groupBy({ by: ["status"], where: { merchantId }, _count: true }),
    db.pointsEntry.groupBy({ by: ["type"], where: { wallet: { merchantId } }, _sum: { points: true } }),
    db.$queryRaw<{ id: string; name: string; scans: number; points: number }[]>`
      SELECT p."id", p."name", count(*)::int AS scans, coalesce(sum(q."points"), 0)::int AS points
      FROM "QrCode" q JOIN "Product" p ON p."id" = q."productId"
      WHERE q."merchantId" = ${merchantId} AND q."status" = 'USED'
      GROUP BY p."id" ORDER BY scans DESC, p."name" LIMIT 5`,
    db.$queryRaw<{ id: string; name: string | null; phone: string; scans: number; points: number }[]>`
      SELECT c."id", c."name", c."phone", count(*)::int AS scans, coalesce(sum(q."points"), 0)::int AS points
      FROM "QrCode" q JOIN "Customer" c ON c."id" = q."customerId"
      WHERE q."merchantId" = ${merchantId} AND q."status" = 'USED'
      GROUP BY c."id" ORDER BY points DESC LIMIT 5`,
  ]);
  const n = (s: string) => byStatus.find((r) => r.status === s)?._count ?? 0;
  const p = (t: string) => Math.abs(points.find((r) => r.type === t)?._sum.points ?? 0);
  return {
    generated: n("UNUSED") + n("USED") + n("VOID"), scanned: n("USED"), pending: n("UNUSED"),
    issued: p("EARN") + p("BONUS"), redeemed: p("REDEEM") - p("REFUND"), topProducts, topCustomers,
  };
}

/** Totals for a shop that uses purchase QR codes. A deleted QR keeps its points but leaves the scan counts. */
export async function purchaseOverview(merchantId: string) {
  const [qrs, customers, scans, points, top] = await Promise.all([
    db.purchaseQr.count({ where: { merchantId } }), db.wallet.count({ where: { merchantId } }),
    db.pointsEntry.count({ where: { purchaseQr: { merchantId } } }),
    db.pointsEntry.groupBy({ by: ["type"], where: { wallet: { merchantId } }, _sum: { points: true } }),
    db.$queryRaw<{ id: string; name: string | null; phone: string; scans: number; points: number }[]>`
      SELECT c."id", c."name", c."phone", count(*)::int AS scans, sum(e."points")::int AS points
      FROM "PointsEntry" e JOIN "PurchaseQr" q ON q."id" = e."purchaseQrId" JOIN "Wallet" w ON w."id" = e."walletId" JOIN "Customer" c ON c."id" = w."customerId"
      WHERE q."merchantId" = ${merchantId}
      GROUP BY c."id" ORDER BY points DESC LIMIT 5`,
  ]);
  const p = (t: string) => Math.abs(points.find((r) => r.type === t)?._sum.points ?? 0);
  return { qrs, customers, scans, issued: p("EARN") + p("BONUS"), redeemed: p("REDEEM") - p("REFUND"), top };
}

/** Collections by town, busiest first. `unknown` counts those without a location. */
export async function scanPlaces(merchantId: string) {
  const rows = await db.$queryRaw<{ place: string | null; scans: number; customers: number; points: number }[]>`
    SELECT e."place", count(DISTINCT split_part(e."dedupeKey", ':', 2))::int AS scans, count(DISTINCT e."walletId")::int AS customers, sum(e."points")::int AS points
    FROM "PointsEntry" e JOIN "Wallet" w ON w."id" = e."walletId"
    WHERE w."merchantId" = ${merchantId} AND split_part(e."dedupeKey", ':', 1) IN ('qr', 'purchase')
    GROUP BY e."place" ORDER BY scans DESC, points DESC, e."place"`;
  return { places: rows.flatMap((r) => (r.place ? [{ ...r, place: r.place }] : [])), unknown: rows.find((r) => !r.place)?.scans ?? 0 };
}

/** Customers who have collected in this town at least once. */
export const collectedIn = (place: string) => ({ entries: { some: { place } } });

/** Every town each customer has collected in, latest first. */
export async function customerPlaces(merchantId: string, walletIds?: string[]) {
  const rows = await db.pointsEntry.groupBy({
    by: ["walletId", "place"], where: { wallet: { merchantId }, place: { not: null }, ...(walletIds && { walletId: { in: walletIds } }) },
    _max: { createdAt: true }, orderBy: { _max: { createdAt: "desc" } },
  });
  const places = new Map<string, string[]>();
  for (const r of rows) places.set(r.walletId, [...(places.get(r.walletId) ?? []), r.place!]);
  return places;
}

export const EXPORTS = ["scans", "customers", "redemptions", "qr", "purchases"] as const;
export type ExportKind = (typeof EXPORTS)[number];
type Cell = string | number | Date | null;

export async function exportRows(merchantId: string, kind: ExportKind, from?: string, to?: string, place?: string): Promise<{ header: string[]; rows: Cell[][] }> {
  const range = from || to ? { ...(from && { gte: istStart(from) }), ...(to && { lt: addDays(istStart(to), 1) }) } : undefined;
  if (kind === "customers") {
    const [rows, places] = await Promise.all([
      db.wallet.findMany({ where: { merchantId, createdAt: range, ...(place && collectedIn(place)) }, include: { customer: true }, orderBy: { createdAt: "desc" } }),
      customerPlaces(merchantId),
    ]);
    return { header: ["Phone", "Name", "Points balance", "Joined", "Places"], rows: rows.map((w) => [w.customer.phone, w.customer.name, w.balance, w.createdAt, places.get(w.id)?.join("; ") ?? null]) };
  }
  if (kind === "purchases") {
    const rows = await db.pointsEntry.findMany({ where: { purchaseQr: { merchantId }, createdAt: range, ...(place && { place }) }, include: { purchaseQr: true, wallet: { include: { customer: true } } }, orderBy: { createdAt: "desc" } });
    return {
      header: ["Date", "Phone", "Name", "Purchase from (Rs)", "QR name", "Points", "Place"],
      rows: rows.map((e) => [e.createdAt, e.wallet.customer.phone, e.wallet.customer.name, e.purchaseQr!.amountPaise / 100, e.purchaseQr!.name, e.points, e.place]),
    };
  }
  if (kind === "redemptions") {
    const rows = await db.redemption.findMany({
      where: { merchantId, status: "COMPLETED", completedAt: range, ...(place && { wallet: collectedIn(place) }) }, include: { wallet: { include: { customer: true } }, staff: true }, orderBy: { completedAt: "desc" },
    });
    return {
      header: ["Date", "Phone", "Name", "Type", "Points", "Value (Rs)", "Staff", "UPI ID", "UPI reference"],
      rows: rows.map((r) => [r.completedAt, r.wallet.customer.phone, r.wallet.customer.name, r.kind, r.points, r.valuePaise / 100, r.staff?.name ?? null, r.upiId, r.note]),
    };
  }
  const rows = await db.qrCode.findMany({
    where: { merchantId, ...(kind === "scans" ? { status: "USED", usedAt: range } : { batch: { createdAt: range } }) },
    include: { product: true, customer: true, batch: true }, orderBy: kind === "scans" ? { usedAt: "desc" } : [{ batch: { createdAt: "desc" } }, { serial: "asc" }],
  });
  const places = new Map((await db.pointsEntry.findMany({ where: { wallet: { merchantId }, type: "EARN", place: { not: null } }, select: { dedupeKey: true, place: true } })).map((e) => [e.dedupeKey, e.place]));
  return {
    header: ["Batch date", "Product", "Sticker no.", "Status", "Scanned at", "Phone", "Name", "Points", "Place", "Device"],
    rows: rows.filter((q) => !place || places.get(`qr:${q.id}`) === place).map((q) => [q.batch.createdAt, q.product.name, q.serial, q.status, q.usedAt, q.customer?.phone ?? null, q.customer?.name ?? null, q.points, places.get(`qr:${q.id}`) ?? null, q.userAgent]),
  };
}

export function toCsv(header: string[], rows: Cell[][]) {
  const cell = (v: Cell) => {
    if (v === null) return "";
    if (typeof v === "number") return String(v);
    let s = v instanceof Date ? istStamp(v) : v;
    // Names come from shoppers; a leading = + - @ would run as a formula in Excel.
    if (/^[=+\-@\t\r]/.test(s) && !/^\+\d+$/.test(s)) s = "'" + s;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // The BOM makes Excel read Malayalam correctly.
  return "\uFEFF" + [header, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");
}

export function istStamp(d: Date) {
  const t = new Date(d.getTime() + 5.5 * 3_600_000).toISOString();
  return `${t.slice(0, 10)} ${t.slice(11, 16)}`;
}
