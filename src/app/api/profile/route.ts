import { z } from "zod";
import { body, optionalInt, optionalText, route } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { apiCustomer } from "@/lib/session";

export const PATCH = route(async (req) => {
  const c = await apiCustomer();
  const input = await body(req, z.object({ name: optionalText(80), birthDay: optionalInt(1, 31, "Day"), birthMonth: optionalInt(1, 12, "Month") }));
  await db.customer.update({ where: { id: c.id }, data: { name: input.name } });
  // The birthday can be set once. Otherwise it could be moved around to collect every birthday offer.
  if (c.birthDay === null && input.birthDay && input.birthMonth) {
    const real = new Date(Date.UTC(2024, input.birthMonth - 1, input.birthDay)).getUTCDate() === input.birthDay;
    if (!real) throw new AppError("date_invalid", "That date does not exist.");
    await db.customer.updateMany({ where: { id: c.id, birthDay: null }, data: { birthDay: input.birthDay, birthMonth: input.birthMonth } });
  }
});
