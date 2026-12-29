import "server-only";
import { z } from "zod";
import { optionalInt, optionalText, text } from "./api";
import { db } from "./db";
import { AppError } from "./errors";

const schema = z.object({
  name: text(120, "Product name"), sku: optionalText(60),
  categoryId: optionalText(40), points: optionalInt(1, 1_000_000, "Points"),
  minRedeemRupees: optionalInt(1, 100_000, "Minimum redeem amount"),
});

export async function parseProduct(json: unknown, merchantId: string) {
  const { minRedeemRupees, ...p } = schema.parse(json);
  if (p.categoryId && !(await db.category.findFirst({ where: { id: p.categoryId, merchantId } }))) {
    throw new AppError("invalid_input", "Pick a category from the list.");
  }
  if (!p.categoryId && p.points === null) throw new AppError("invalid_input", "Enter points, or pick a category that has points.");
  return { ...p, minRedeemPaise: minRedeemRupees === null ? null : minRedeemRupees * 100 };
}
