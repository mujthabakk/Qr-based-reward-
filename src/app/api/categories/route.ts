import { z } from "zod";
import { body, int, route, text } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { apiOwner } from "@/lib/session";

export const POST = route(async (req) => {
  const { merchantId } = await apiOwner();
  const input = await body(req, z.object({ name: text(60, "Category name"), points: int(1, 1_000_000, "Points") }));
  if (await db.category.findUnique({ where: { merchantId_name: { merchantId, name: input.name } } })) {
    throw new AppError("duplicate", "You already have a category with this name.", 409);
  }
  await db.category.create({ data: { ...input, merchantId } });
});
