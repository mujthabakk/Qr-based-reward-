import bcrypt from "bcryptjs";
import { z } from "zod";
import { body, route, text } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { apiOwner } from "@/lib/session";

export const POST = route(async (req) => {
  const { merchantId } = await apiOwner();
  const i = await body(req, z.object({
    name: text(80, "Name"), email: z.email("Enter a valid email").trim().toLowerCase(),
    password: z.string().min(8, "Use at least 8 characters for the password").max(72), pin: z.string().regex(/^\d{4,6}$/, "PIN must be 4 to 6 digits"),
  }));
  if (await db.user.findUnique({ where: { email: i.email } })) throw new AppError("email_taken", "This email already has an account.", 409);
  await db.user.create({
    data: { name: i.name, email: i.email, role: "STAFF", merchantId, passwordHash: await bcrypt.hash(i.password, 12), pinHash: await bcrypt.hash(i.pin, 12) },
  });
});
