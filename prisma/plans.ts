import type { PrismaClient } from "../src/generated/prisma/client";

const PLANS = [
  { tier: "TRIAL", name: "Free trial", pricePaise: 0, durationDays: 14, maxProducts: 5, maxQrPerMonth: 100, maxCustomers: 100 },
  { tier: "BASIC", name: "Basic", pricePaise: 99_900, durationDays: 365, maxProducts: 25, maxQrPerMonth: 1_000, maxCustomers: 1_000 },
  { tier: "GROWTH", name: "Growth", pricePaise: 499_900, durationDays: 365, maxProducts: 200, maxQrPerMonth: 10_000, maxCustomers: 10_000 },
  { tier: "PRO", name: "Pro", pricePaise: 999_900, durationDays: 365, maxProducts: null, maxQrPerMonth: 50_000, maxCustomers: null },
] as const;

/** Adds missing plans. Never overwrites limits or prices a super admin has changed. */
export async function seedPlans(db: PrismaClient) {
  for (const p of PLANS) await db.plan.upsert({ where: { tier: p.tier }, create: p, update: {} });
}
