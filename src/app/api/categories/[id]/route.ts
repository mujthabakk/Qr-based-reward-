import { z } from "zod";
import { body, int, route } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { apiOwner } from "@/lib/session";

export const PATCH = route(async (req, { id }) => {
  const { merchantId } = await apiOwner();
  const data = await body(req, z.object({ points: int(1, 1_000_000, "Points") }));
  const { count } = await db.category.updateMany({ where: { id, merchantId }, data });
  if (!count) throw new AppError("not_found", "Category not found.", 404);
});

export const DELETE = route(async (_req, { id }) => {
  const { merchantId } = await apiOwner();
  if (await db.product.count({ where: { categoryId: id, merchantId } })) {
    throw new AppError("in_use", "Products still use this category. Move them first.", 409);
  }
  await db.category.deleteMany({ where: { id, merchantId } });
});
