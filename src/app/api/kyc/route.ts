import { body, route } from "@/lib/api";
import { seal } from "@/lib/crypto";
import { db } from "@/lib/db";
import { paymentsOn } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { kycInput } from "@/lib/kyc-input";
import { limit } from "@/lib/rate-limit";
import { apiOwner } from "@/lib/session";

/** Any change goes back to the super admin for review. */
export const POST = route(async (req) => {
  const { merchantId } = await apiOwner();
  if (!paymentsOn()) throw new AppError("payments_off", "This is switched off.", 404);
  const { pan, account, account2: _, ...i } = await body(req, kycInput);
  await limit(`kyc:${merchantId}`, 10, 3600);
  const data = {
    ...i, panSealed: seal(pan), panEnd: pan.slice(-4), accountSealed: seal(account), accountEnd: account.slice(-4),
    status: "SUBMITTED" as const, reason: null, submittedAt: new Date(), reviewedAt: null,
  };
  await db.merchantKyc.upsert({ where: { merchantId }, create: { merchantId, ...data }, update: data });
});
