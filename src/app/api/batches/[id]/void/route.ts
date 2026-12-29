import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { apiOwner } from "@/lib/session";

/** Kills every unused sticker in a batch, for a lost or stolen sheet. */
export const POST = route(async (_req, { id }) => {
  const user = await apiOwner();
  const { count } = await db.qrCode.updateMany({ where: { batchId: id, merchantId: user.merchantId, status: "UNUSED" }, data: { status: "VOID" } });
  if (!count) throw new AppError("empty", "This batch has no unused stickers.", 404);
  await db.auditLog.create({ data: { actorId: user.id, merchantId: user.merchantId, action: "batch.void", detail: `${id}: ${count}` } });
  return { count };
});
