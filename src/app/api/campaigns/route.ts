import { z } from "zod";
import { body, optionalInt, optionalText, route, text, ymd } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { apiOwner } from "@/lib/session";
import { istEnd, istStart } from "@/lib/time";

export const POST = route(async (req) => {
  const { merchantId } = await apiOwner();
  const i = await body(req, z.object({
    name: text(80, "Name"), type: z.enum(["MULTIPLIER", "FLAT_BONUS", "BIRTHDAY"]),
    multiplierPct: optionalInt(110, 1000, "Multiplier"), bonusPoints: optionalInt(1, 1_000_000, "Bonus points"),
    productId: optionalText(40), from: ymd, to: ymd,
  }));
  if (i.to < i.from) throw new AppError("invalid_input", "The end date is before the start date.");
  if (i.type === "MULTIPLIER" ? !i.multiplierPct : !i.bonusPoints) throw new AppError("invalid_input", "Enter how much bonus to give.");
  if (i.productId && !(await db.product.findFirst({ where: { id: i.productId, merchantId } }))) throw new AppError("invalid_input", "Pick a product from the list.");
  await db.campaign.create({
    data: {
      merchantId, name: i.name, type: i.type, startsAt: istStart(i.from), endsAt: istEnd(i.to),
      multiplierPct: i.type === "MULTIPLIER" ? i.multiplierPct : null,
      bonusPoints: i.type === "MULTIPLIER" ? null : i.bonusPoints,
      productId: i.type === "BIRTHDAY" ? null : i.productId,
    },
  });
});
