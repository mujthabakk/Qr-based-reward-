import { z } from "zod";
import { body, int, optionalInt, route, text } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { apiOwner } from "@/lib/session";

export const PATCH = route(async (req) => {
  const { merchantId } = await apiOwner();
  const { conversionRupees, ...i } = await body(req, z.object({
    name: text(80, "Business name"), city: text(60, "City"),
    conversionPoints: int(1, 1_000_000, "Points"),
    conversionRupees: z.coerce.number({ error: "Rupees must be a number" }).min(0.01, "Rupees must be more than 0").max(100_000, "Rupees is too high"),
    minRedeemPoints: int(1, 10_000_000, "Minimum points"),
    stickerLang: z.enum(["en", "ml"], "Pick a sticker language").optional(),
    pointsExpiryDays: optionalInt(1, 3650, "Expiry days"),
  }));
  const conversionPaise = Math.round(conversionRupees * 100);
  if ((i.minRedeemPoints * conversionPaise) / i.conversionPoints < 1) throw new AppError("invalid_input", "At this rate the minimum is worth less than one paisa.");
  await db.merchant.update({ where: { id: merchantId }, data: { ...i, conversionPaise } });
});
