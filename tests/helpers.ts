import { randomUUID } from "node:crypto";
import { seedPlans } from "../prisma/plans";
import { newNonce, signQr } from "@/lib/crypto";
import { db } from "@/lib/db";
import { addDays } from "@/lib/time";

export const device = (id = randomUUID()) => ({ ip: "1.2.3.4", userAgent: "test", deviceId: id });

export async function shop(over: object = {}) {
  await seedPlans(db);
  const merchant = await db.merchant.create({ data: { name: "Shop", phone: "+919800000000", city: "Kochi", planEndsAt: addDays(new Date(), 10), conversionPoints: 1000, conversionPaise: 10_000, minRedeemPoints: 1000, ...over } });
  const staff = await db.user.create({ data: { email: `${randomUUID()}@t.test`, name: "S", role: "STAFF", passwordHash: "x", merchantId: merchant.id } });
  const product = await db.product.create({ data: { merchantId: merchant.id, name: "Product A", points: 500 } });
  const batch = await db.qrBatch.create({ data: { merchantId: merchant.id, productId: product.id, quantity: 1 } });
  let serial = 0;
  const sticker = async () => {
    const nonce = newNonce();
    const qr = await db.qrCode.create({ data: { nonce, serial: ++serial, merchantId: merchant.id, productId: product.id, batchId: batch.id } });
    return { id: qr.id, serial: qr.serial, token: signQr(nonce) };
  };
  return { merchant, staff, product, batch, sticker };
}

export const customer = (over: object = {}) =>
  db.customer.create({ data: { phone: "+91" + String(6e9 + Math.floor(Math.random() * 3.9e9)), ...over } });

export const walletOf = (customerId: string, merchantId: string) =>
  db.wallet.findUniqueOrThrow({ where: { customerId_merchantId: { customerId, merchantId } }, include: { entries: true } });

/** The rule everything else depends on: balance = sum of ledger = unspent credits. */
export async function ledgerAgrees(customerId: string, merchantId: string) {
  const w = await walletOf(customerId, merchantId);
  const sum = w.entries.reduce((s, e) => s + e.points, 0);
  const unspent = w.entries.reduce((s, e) => s + e.remaining, 0);
  return w.balance === sum && w.balance === unspent && w.balance >= 0;
}

export const outcomes = async (ps: Promise<unknown>[]) => {
  const r = await Promise.allSettled(ps);
  return { ok: r.filter((x) => x.status === "fulfilled").length, codes: r.flatMap((x) => (x.status === "rejected" ? [x.reason.code ?? String(x.reason)] : [])) };
};
