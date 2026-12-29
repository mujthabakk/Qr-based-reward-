import { z } from "zod";
import { body, int, optionalText, route } from "@/lib/api";
import { MAX_BATCH } from "@/lib/constants";
import { newNonce } from "@/lib/crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { assertWithinPlan } from "@/lib/plans";
import { apiOwner } from "@/lib/session";

export const POST = route(async (req) => {
  const { merchantId } = await apiOwner();
  const input = await body(req, z.object({ productId: z.string().min(1, "Pick a product"), quantity: int(1, MAX_BATCH, "Quantity"), note: optionalText(120) }));
  if (!(await db.product.findFirst({ where: { id: input.productId, merchantId, archivedAt: null } }))) {
    throw new AppError("not_found", "Pick a product from the list.", 404);
  }
  const id = await db.$transaction(async (tx) => {
    await assertWithinPlan(tx, merchantId, { qr: input.quantity });
    const batch = await tx.qrBatch.create({ data: { ...input, merchantId } });
    await tx.qrCode.createMany({
      data: Array.from({ length: input.quantity }, (_, i) => ({ nonce: newNonce(), serial: i + 1, batchId: batch.id, productId: input.productId, merchantId })),
    });
    return batch.id;
  }, { timeout: 30_000 });
  return { id };
});
