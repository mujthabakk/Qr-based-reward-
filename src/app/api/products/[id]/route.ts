import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { parseProduct } from "@/lib/product-input";
import { apiOwner } from "@/lib/session";

const missing = () => new AppError("not_found", "Product not found.", 404);

export const PATCH = route(async (req, { id }) => {
  const { merchantId } = await apiOwner();
  const data = await parseProduct(await req.json(), merchantId);
  const { count } = await db.product.updateMany({ where: { id, merchantId, archivedAt: null }, data });
  if (!count) throw missing();
});

/** Removed products are only hidden: stickers already on shelves must keep working. */
export const DELETE = route(async (_req, { id }) => {
  const { merchantId } = await apiOwner();
  const { count } = await db.product.updateMany({ where: { id, merchantId, archivedAt: null }, data: { archivedAt: new Date() } });
  if (!count) throw missing();
});
