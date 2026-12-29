import { z } from "zod";
import { body, route } from "@/lib/api";
import { newNonce } from "@/lib/crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { purchaseQrData, purchaseQrInput } from "@/lib/purchase-qr-input";
import { apiOwner } from "@/lib/session";

const schema = z.discriminatedUnion("action", [
  purchaseQrInput.extend({ action: z.literal("edit") }),
  z.object({ action: z.literal("active"), active: z.boolean() }),
  z.object({ action: z.literal("renew") }),
]);

const missing = () => new AppError("not_found", "QR code not found.", 404);

export const PATCH = route(async (req, { id }) => {
  const { merchantId } = await apiOwner();
  const { action, ...i } = await body(req, schema);
  const data = action === "renew" ? { nonce: newNonce() } : "active" in i ? { active: i.active } : purchaseQrData(purchaseQrInput.parse(i));
  const { count } = await db.purchaseQr.updateMany({ where: { id, merchantId }, data });
  if (!count) throw missing();
});

/** Points already given stay in customers' wallets. */
export const DELETE = route(async (_req, { id }) => {
  const { merchantId } = await apiOwner();
  const { count } = await db.purchaseQr.deleteMany({ where: { id, merchantId } });
  if (!count) throw missing();
});
