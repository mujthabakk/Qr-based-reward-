import bcrypt from "bcryptjs";
import { z } from "zod";
import { body, route, text } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { sendWelcome } from "@/lib/notify";
import { normalizePhone } from "@/lib/phone";
import { activatePlan } from "@/lib/plans";
import { limit } from "@/lib/rate-limit";
import { device } from "@/lib/request";
import { startUserSession } from "@/lib/session";

const schema = z.object({
  business: text(80, "Business name"), city: text(60, "City"), name: text(80, "Your name"),
  kind: z.enum(["PRODUCT", "SERVICE"]).default("PRODUCT"),
  dial: z.string().max(4), phone: z.string().max(20),
  email: z.email("Enter a valid email").trim().toLowerCase().max(200),
  password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
});

export const POST = route(async (req) => {
  const input = await body(req, schema);
  await limit(`register:ip:${(await device()).ip}`, 10, 3600);
  const phone = normalizePhone(input.dial, input.phone);
  if (!phone) throw new AppError("phone_invalid", "Enter a valid mobile number.");
  if (await db.user.findUnique({ where: { email: input.email } })) {
    throw new AppError("email_taken", "This email already has an account. Log in instead.", 409);
  }
  const passwordHash = await bcrypt.hash(input.password, 12);
  const user = await db.$transaction(async (tx) => {
    const m = await tx.merchant.create({ data: { name: input.business, kind: input.kind, city: input.city, phone, planEndsAt: new Date() } });
    await activatePlan(tx, m, "TRIAL");
    return tx.user.create({ data: { email: input.email, name: input.name, passwordHash, role: "OWNER", merchantId: m.id } });
  });
  await startUserSession(user.id);
  await sendWelcome(user.email, user.name);
});
