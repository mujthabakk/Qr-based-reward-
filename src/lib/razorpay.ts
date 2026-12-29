import "server-only";
import { createHmac } from "node:crypto";
import { safeEqual } from "./crypto";
import { db } from "./db";
import { addToBalance } from "./balance";
import { env, isSet, paymentsOn } from "./env";
import { AppError } from "./errors";
import { fmtDate, fmtRupees } from "./format";
import { sendPaymentReceipt } from "./notify";
import { activatePlan } from "./plans";

export const razorpayKeysSet = () => isSet(env().RAZORPAY_KEY_ID) && isSet(env().RAZORPAY_KEY_SECRET);
/** Whether a new payment may start. One already under way is still confirmed after payments are switched off. */
export const razorpayReady = () => paymentsOn() && razorpayKeysSet();

export async function createOrder(amountPaise: number, receipt: string, notes: Record<string, string>) {
  const e = env();
  if (!razorpayReady()) throw new AppError("payments_off", "Online payment is not set up yet. Contact Scan It support.", 503);
  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: "Basic " + Buffer.from(`${e.RAZORPAY_KEY_ID}:${e.RAZORPAY_KEY_SECRET}`).toString("base64"),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ amount: amountPaise, currency: "INR", receipt, notes }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) {
    console.error("razorpay order failed", res.status, await res.text());
    throw new AppError("payment_failed", "Could not start the payment. Please try again.", 502);
  }
  return (await res.json()) as { id: string };
}

const hmac = (secret: string, data: string) => createHmac("sha256", secret).update(data).digest("hex");

export const checkoutSignatureOk = (orderId: string, paymentId: string, signature: string) =>
  safeEqual(signature, hmac(env().RAZORPAY_KEY_SECRET!, `${orderId}|${paymentId}`));

export const webhookSignatureOk = (raw: string, signature: string) =>
  isSet(env().RAZORPAY_WEBHOOK_SECRET) && safeEqual(signature, hmac(env().RAZORPAY_WEBHOOK_SECRET!, raw));

/** Both the browser callback and the webhook call this; whichever arrives first activates the plan or adds the money, once. */
export async function markPaid(orderId: string, paymentId: string) {
  const done = await db.$transaction(async (tx) => {
    const { count } = await tx.payment.updateMany({
      where: { razorpayOrderId: orderId, status: { not: "PAID" } },
      data: { status: "PAID", razorpayPaymentId: paymentId, paidAt: new Date() },
    });
    if (!count) return null;
    const payment = await tx.payment.findUniqueOrThrow({ where: { razorpayOrderId: orderId }, include: { merchant: true } });
    if (!payment.planTier) {
      await addToBalance(tx, payment.merchantId, { type: "TOPUP", amountPaise: payment.amountPaise, label: `Added online, ${paymentId}`, dedupeKey: `topup:${payment.id}` });
      return null;
    }
    const merchant = await activatePlan(tx, payment.merchant, payment.planTier, payment.id);
    return { payment, merchant };
  });
  if (!done) return;
  const [owner, plan] = await Promise.all([
    db.user.findFirst({ where: { merchantId: done.merchant.id, role: "OWNER" } }),
    db.plan.findUnique({ where: { tier: done.payment.planTier! } }),
  ]);
  if (owner && plan) await sendPaymentReceipt(owner.email, plan.name, fmtRupees(done.payment.amountPaise), fmtDate(done.merchant.planEndsAt));
}
