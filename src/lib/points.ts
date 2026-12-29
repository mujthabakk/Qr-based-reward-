import "server-only";
import type { Campaign, RedemptionKind } from "@/generated/prisma/client";
import { REDEMPTION_CODE_MINUTES } from "./constants";
import { newRedemptionCode, verifyQr } from "./crypto";
import { db, type Tx } from "./db";
import { AppError } from "./errors";
import { pointsToPaise } from "./format";
import type { Device } from "./request";
import { addDays, istParts } from "./time";

/** Serialises every balance change on one wallet. Take this lock before reading the balance. */
async function lockWallet(tx: Tx, walletId: string) {
  await tx.$queryRaw`SELECT 1 FROM "Wallet" WHERE "id" = ${walletId} FOR UPDATE`;
}

type Credit = { type: "EARN" | "BONUS"; points: number; label: string; campaignId?: string; dedupeKey: string };

async function credit(tx: Tx, walletId: string, expiryDays: number | null, credits: Credit[]) {
  const expiresAt = expiryDays ? addDays(new Date(), expiryDays) : null;
  const rows = credits.filter((c) => c.points > 0).map((c) => ({ ...c, walletId, remaining: c.points, expiresAt }));
  const total = rows.reduce((s, r) => s + r.points, 0);
  await tx.pointsEntry.createMany({ data: rows });
  return tx.wallet.update({ where: { id: walletId }, data: { balance: { increment: total } } });
}

/** Moves expired credits out of the balance. Caller must hold the wallet lock. */
async function expireLocked(tx: Tx, walletId: string) {
  const due = await tx.pointsEntry.findMany({ where: { walletId, remaining: { gt: 0 }, expiresAt: { lte: new Date() } } });
  const total = due.reduce((s, e) => s + e.remaining, 0);
  if (!total) return;
  await tx.pointsEntry.updateMany({ where: { id: { in: due.map((e) => e.id) } }, data: { remaining: 0 } });
  await tx.pointsEntry.create({ data: { walletId, type: "EXPIRE", points: -total, label: "expired" } });
  await tx.wallet.update({ where: { id: walletId }, data: { balance: { decrement: total } } });
}

export async function expireWallet(walletId: string) {
  const due = await db.pointsEntry.count({ where: { walletId, remaining: { gt: 0 }, expiresAt: { lte: new Date() } } });
  if (due) await db.$transaction(async (tx) => { await lockWallet(tx, walletId); await expireLocked(tx, walletId); });
}

/** Best multiplier wins; flat bonuses add up. */
export function campaignBonuses(base: number, campaigns: Pick<Campaign, "id" | "name" | "type" | "multiplierPct" | "bonusPoints">[]) {
  const best = campaigns
    .filter((c) => c.type === "MULTIPLIER" && (c.multiplierPct ?? 0) > 100)
    .sort((a, b) => b.multiplierPct! - a.multiplierPct!)[0];
  const out = campaigns
    .filter((c) => c.type === "FLAT_BONUS" && c.bonusPoints)
    .map((c) => ({ campaignId: c.id, label: c.name, points: c.bonusPoints! }));
  if (best) out.unshift({ campaignId: best.id, label: best.name, points: Math.floor((base * (best.multiplierPct! - 100)) / 100) });
  return out;
}

type Priced = { merchantId: string; productId: string; product: { points: number | null; category: { points: number } | null } };

/** What a sticker is worth right now, including live campaigns. */
export async function stickerPoints(qr: Priced) {
  const now = new Date();
  const base = qr.product.points ?? qr.product.category?.points ?? 0;
  const bonuses = campaignBonuses(base, await db.campaign.findMany({
    where: {
      merchantId: qr.merchantId, active: true, type: { not: "BIRTHDAY" },
      startsAt: { lte: now }, endsAt: { gte: now }, OR: [{ productId: null }, { productId: qr.productId }],
    },
  }));
  return { base, bonuses, total: base + bonuses.reduce((s, b) => s + b.points, 0) };
}

export async function claimQr(token: string, customerId: string, device: Device) {
  const nonce = verifyQr(token);
  if (!nonce) throw new AppError("qr_invalid", "This is not a genuine ScanKitti QR code.", 404);

  const qr = await db.qrCode.findUnique({ where: { nonce }, include: { merchant: true, product: { include: { category: true } } } });
  if (!qr || qr.status === "VOID") throw new AppError("qr_invalid", "This QR code is not valid.", 404);
  if (qr.merchant.status === "BLOCKED") throw new AppError("shop_unavailable", "This shop is not accepting scans right now.", 403);

  const now = new Date();
  const { base, bonuses, total } = await stickerPoints(qr);

  const wallet = await db.$transaction(async (tx) => {
    // The conditional update is the single-use guarantee: of any number of
    // simultaneous claims, Postgres lets exactly one change UNUSED to USED.
    const { count } = await tx.qrCode.updateMany({
      where: { id: qr.id, status: "UNUSED" },
      data: { status: "USED", usedAt: now, customerId, points: total, ...device },
    });
    if (!count) return null;
    // Not upsert(): that reads first, and fails when two first-time claims race.
    const key = { customerId, merchantId: qr.merchantId };
    await tx.wallet.createMany({ data: key, skipDuplicates: true });
    const w = await tx.wallet.findUniqueOrThrow({ where: { customerId_merchantId: key } });
    await tx.scanEvent.create({ data: { qrCodeId: qr.id, result: "REDEEMED", customerId, ...device } });
    return credit(tx, w.id, qr.merchant.pointsExpiryDays, [
      { type: "EARN", points: base, label: qr.product.name, dedupeKey: `qr:${qr.id}` },
      ...bonuses.map((b) => ({ type: "BONUS" as const, ...b, dedupeKey: `qr:${qr.id}:${b.campaignId}` })),
    ]);
  });
  if (!wallet) throw new AppError("qr_used", "This QR code has already been redeemed.", 409);

  return { merchantId: qr.merchantId, merchantName: qr.merchant.name, base, bonuses, total, balance: wallet.balance, valuePaise: pointsToPaise(wallet.balance, qr.merchant) };
}

export async function createRedemption(customerId: string, merchantId: string, points: number, kind: RedemptionKind) {
  return db.$transaction(async (tx) => {
    const found = await tx.wallet.findUnique({ where: { customerId_merchantId: { customerId, merchantId } }, include: { merchant: true } });
    if (!found) throw new AppError("no_wallet", "You have no points with this shop.", 404);
    const m = found.merchant;
    if (m.status === "BLOCKED") throw new AppError("shop_unavailable", "This shop is not accepting redemptions right now.", 403);
    await lockWallet(tx, found.id);
    await expireLocked(tx, found.id);
    const { balance } = await tx.wallet.findUniqueOrThrow({ where: { id: found.id } });
    if (points < m.minRedeemPoints) throw new AppError("below_minimum", `Redeem at least ${m.minRedeemPoints} points.`);
    if (points > balance) throw new AppError("not_enough_points", "You do not have that many points.");
    const valuePaise = pointsToPaise(points, m);
    if (valuePaise < 1) throw new AppError("below_minimum", "Those points are not worth anything yet.");

    // One live code per wallet, so a balance can never back two codes.
    await tx.redemption.updateMany({ where: { walletId: found.id, status: "PENDING" }, data: { status: "CANCELLED" } });
    return tx.redemption.create({
      data: {
        merchantId, walletId: found.id, kind, points, valuePaise, code: newRedemptionCode(),
        expiresAt: new Date(Date.now() + REDEMPTION_CODE_MINUTES * 60_000),
      },
    });
  });
}

export async function findRedemption(merchantId: string, code: string) {
  const r = await db.redemption.findUnique({ where: { merchantId_code: { merchantId, code } }, include: { wallet: { include: { customer: true } } } });
  if (!r || r.status === "CANCELLED") throw new AppError("code_invalid", "No such code. Check it with the customer.", 404);
  if (r.status === "COMPLETED") throw new AppError("code_used", "This code has already been used.", 409);
  if (r.status === "EXPIRED" || r.expiresAt <= new Date()) throw new AppError("code_expired", "This code has expired. Ask the customer to create a new one.", 410);
  return r;
}

export async function completeRedemption(merchantId: string, staffId: string, code: string) {
  const r = await findRedemption(merchantId, code);
  return db.$transaction(async (tx) => {
    const now = new Date();
    const { count } = await tx.redemption.updateMany({
      where: { id: r.id, status: "PENDING", expiresAt: { gt: now } },
      data: { status: "COMPLETED", completedAt: now, staffId },
    });
    if (!count) throw new AppError("code_used", "This code has already been used.", 409);

    await lockWallet(tx, r.walletId);
    await expireLocked(tx, r.walletId);
    const lots = await tx.pointsEntry.findMany({
      where: { walletId: r.walletId, remaining: { gt: 0 } },
      orderBy: [{ expiresAt: { sort: "asc", nulls: "last" } }, { createdAt: "asc" }],
    });
    let left = r.points;
    for (const lot of lots) {
      if (!left) break;
      const take = Math.min(left, lot.remaining);
      await tx.pointsEntry.update({ where: { id: lot.id }, data: { remaining: { decrement: take } } });
      left -= take;
    }
    // Throwing rolls the whole transaction back, so the code stays unused.
    if (left) throw new AppError("not_enough_points", "The customer no longer has enough points.", 409);

    await tx.pointsEntry.create({
      data: { walletId: r.walletId, type: "REDEEM", points: -r.points, label: r.kind === "DISCOUNT" ? "discount" : "cashback", redemptionId: r.id },
    });
    const w = await tx.wallet.update({ where: { id: r.walletId }, data: { balance: { decrement: r.points } } });
    return { points: r.points, valuePaise: r.valuePaise, kind: r.kind, balance: w.balance };
  });
}

/** Credits today's birthdays. Safe to run any number of times a day. */
export async function awardBirthdays(now = new Date()) {
  const { year, month, day } = istParts(now);
  const leap = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
  const days = month === 2 && day === 28 && !leap ? [28, 29] : [day];
  const campaigns = await db.campaign.findMany({
    where: { type: "BIRTHDAY", active: true, startsAt: { lte: now }, endsAt: { gte: now }, merchant: { status: "ACTIVE" } },
    include: { merchant: true },
  });
  const awarded: { phone: string; merchant: string; points: number }[] = [];
  for (const c of campaigns) {
    const wallets = await db.wallet.findMany({
      where: { merchantId: c.merchantId, customer: { birthMonth: month, birthDay: { in: days } } },
      include: { customer: true },
    });
    for (const w of wallets) {
      const dedupeKey = `birthday:${c.id}:${w.id}:${year}`;
      if (await db.pointsEntry.findUnique({ where: { dedupeKey } })) continue;
      try {
        await db.$transaction((tx) => credit(tx, w.id, c.merchant.pointsExpiryDays, [{ type: "BONUS", points: c.bonusPoints ?? 0, label: c.name, campaignId: c.id, dedupeKey }]));
        awarded.push({ phone: w.customer.phone, merchant: c.merchant.name, points: c.bonusPoints ?? 0 });
      } catch (e) {
        // P2002: another run credited it first.
        if ((e as { code?: string }).code !== "P2002") throw e;
      }
    }
  }
  return awarded;
}

export async function expireAllDue() {
  const due = await db.pointsEntry.findMany({
    where: { remaining: { gt: 0 }, expiresAt: { lte: new Date() } }, distinct: ["walletId"], select: { walletId: true },
  });
  for (const { walletId } of due) await expireWallet(walletId);
  return due.length;
}

