import bcrypt from "bcryptjs";
import { z } from "zod";
import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { clearLimit } from "@/lib/rate-limit";
import { apiOwner } from "@/lib/session";

/** Sets a PIN (staff or the owner's own), or turns a staff login on or off. */
export const PATCH = route(async (req, { id }) => {
  const owner = await apiOwner();
  const i = await body(req, z.object({ pin: z.string().regex(/^\d{4,6}$/, "PIN must be 4 to 6 digits").optional(), active: z.boolean().optional() }));
  const target = await db.user.findFirst({ where: { id, merchantId: owner.merchantId } });
  if (!target) throw new AppError("not_found", "Staff member not found.", 404);
  if (i.active !== undefined && target.role === "OWNER") throw new AppError("forbidden", "The owner account cannot be turned off.", 403);
  await db.user.update({ where: { id }, data: { active: i.active, ...(i.pin && { pinHash: await bcrypt.hash(i.pin, 12) }) } });
  if (i.pin) await clearLimit(`pin:${id}`);
  if (i.active === false) await db.session.deleteMany({ where: { userId: id } });
});
