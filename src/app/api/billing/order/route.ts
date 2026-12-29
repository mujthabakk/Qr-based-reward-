import { z } from "zod";
import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { createOrder } from "@/lib/razorpay";
import { apiOwner } from "@/lib/session";

export const POST = route(async (req) => {
  const user = await apiOwner();
  const { tier } = await body(req, z.object({ tier: z.enum(["BASIC", "GROWTH", "PRO"]) }));
  const plan = await db.plan.findUniqueOrThrow({ where: { tier } });
  const order = await createOrder(plan.pricePaise, `sk_${Date.now()}`, { merchantId: user.merchantId, tier });
  await db.payment.create({ data: { merchantId: user.merchantId, planTier: tier, amountPaise: plan.pricePaise, razorpayOrderId: order.id } });
  return { orderId: order.id, amount: plan.pricePaise, keyId: env().RAZORPAY_KEY_ID, description: `${plan.name} plan, 1 year`, email: user.email, contact: user.merchant.phone };
});
