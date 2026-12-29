import { body, route } from "@/lib/api";
import { newNonce } from "@/lib/crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { assertWithinPlan } from "@/lib/plans";
import { purchaseQrData, purchaseQrInput } from "@/lib/purchase-qr-input";
import { apiOwner } from "@/lib/session";

export const POST = route(async (req) => {
  const { merchantId, merchant } = await apiOwner();
  if (merchant.kind !== "SERVICE") throw new AppError("not_found", "Purchase QR codes are for shops and services.", 404);
  const data = purchaseQrData(await body(req, purchaseQrInput));
  await db.$transaction(async (tx) => {
    await assertWithinPlan(tx, merchantId, {});
    await tx.purchaseQr.create({ data: { ...data, merchantId, nonce: newNonce() } });
  });
});
