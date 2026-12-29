import { z } from "zod";
import { body, int, route } from "@/lib/api";
import { db } from "@/lib/db";
import { env, paymentsOn } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { createOrder } from "@/lib/razorpay";
import { apiOwner } from "@/lib/session";

export const POST = route(async (req) => {
  const user = await apiOwner();
  if (!paymentsOn()) throw new AppError("payments_off", "This is switched off.", 404);
  const { rupees } = await body(req, z.object({ rupees: int(100, 100_000, "Amount") }));
  const kyc = await db.merchantKyc.findUnique({ where: { merchantId: user.merchantId } });
  if (kyc?.status !== "VERIFIED") throw new AppError("kyc_needed", "Scan It must approve your KYC before you can add money.", 403);
  const amountPaise = rupees * 100;
  const order = await createOrder(amountPaise, `sb_${Date.now()}`, { merchantId: user.merchantId, purpose: "reward_balance" });
  await db.payment.create({ data: { merchantId: user.merchantId, amountPaise, razorpayOrderId: order.id } });
  return { orderId: order.id, amount: amountPaise, keyId: env().RAZORPAY_KEY_ID, description: "Reward balance", email: user.email, contact: user.merchant.phone };
});
