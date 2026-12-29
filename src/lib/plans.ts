import "server-only";
import type { Merchant, PlanTier } from "@/generated/prisma/client";
import { db, type Tx } from "./db";
import { AppError } from "./errors";
import { addDays, istMonthStart } from "./time";

export async function usage(merchantId: string, client: Tx = db) {
  const [products, qr, customers] = await Promise.all([
    client.product.count({ where: { merchantId, archivedAt: null } }),
    client.qrBatch.aggregate({ where: { merchantId, createdAt: { gte: istMonthStart() } }, _sum: { quantity: true } }),
    client.wallet.count({ where: { merchantId } }),
  ]);
  return { products, qrThisMonth: qr._sum.quantity ?? 0, customers };
}

/**
 * Checks a plan limit while holding the merchant row, so parallel requests cannot both slip under it.
 * Shoppers are never refused points because of a plan: going over the customer limit only stops new stickers.
 */
export async function assertWithinPlan(tx: Tx, merchantId: string, add: { products?: number; qr?: number }) {
  await tx.$queryRaw`SELECT 1 FROM "Merchant" WHERE "id" = ${merchantId} FOR UPDATE`;
  const m = await tx.merchant.findUniqueOrThrow({ where: { id: merchantId } });
  if (m.planEndsAt <= new Date()) throw new AppError("plan_expired", "Your plan has ended. Renew it on the Billing page to continue.", 402);
  const plan = await tx.plan.findUniqueOrThrow({ where: { tier: m.planTier } });
  const u = await usage(merchantId, tx);
  const over = (what: string, max: number) =>
    new AppError("plan_limit", `Your ${plan.name} plan allows ${max.toLocaleString("en-IN")} ${what}. Upgrade on the Billing page.`, 402);
  if (add.products && plan.maxProducts !== null && u.products + add.products > plan.maxProducts) throw over("products", plan.maxProducts);
  if (add.qr) {
    if (plan.maxQrPerMonth !== null && u.qrThisMonth + add.qr > plan.maxQrPerMonth) throw over("QR codes per month", plan.maxQrPerMonth);
    if (plan.maxCustomers !== null && u.customers > plan.maxCustomers) throw over("customers", plan.maxCustomers);
  }
}

/** Renewing the same plan adds to the time left; changing plan starts today. */
export async function activatePlan(tx: Tx, merchant: Pick<Merchant, "id" | "planTier" | "planEndsAt">, tier: PlanTier, paymentId?: string) {
  const plan = await tx.plan.findUniqueOrThrow({ where: { tier } });
  const now = new Date();
  const startsAt = merchant.planTier === tier && merchant.planEndsAt > now ? merchant.planEndsAt : now;
  const endsAt = addDays(startsAt, plan.durationDays);
  await tx.subscription.create({ data: { merchantId: merchant.id, planTier: tier, startsAt, endsAt, paymentId } });
  return tx.merchant.update({ where: { id: merchant.id }, data: { planTier: tier, planEndsAt: endsAt } });
}
