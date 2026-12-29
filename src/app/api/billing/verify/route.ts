import { z } from "zod";
import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { checkoutSignatureOk, markPaid, razorpayKeysSet } from "@/lib/razorpay";
import { apiOwner } from "@/lib/session";

export const POST = route(async (req) => {
  const { merchantId } = await apiOwner();
  const i = await body(req, z.object({ razorpay_order_id: z.string(), razorpay_payment_id: z.string(), razorpay_signature: z.string() }));
  const payment = await db.payment.findFirst({ where: { razorpayOrderId: i.razorpay_order_id, merchantId } });
  if (!payment || !razorpayKeysSet() || !checkoutSignatureOk(i.razorpay_order_id, i.razorpay_payment_id, i.razorpay_signature)) {
    throw new AppError("payment_unverified", "This payment could not be verified.", 400);
  }
  await markPaid(i.razorpay_order_id, i.razorpay_payment_id);
});
