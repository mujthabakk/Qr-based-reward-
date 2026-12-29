import bcrypt from "bcryptjs";
import { z } from "zod";
import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { clearLimit, limit } from "@/lib/rate-limit";
import { device } from "@/lib/request";
import { startUserSession } from "@/lib/session";

// Compared when the email is unknown, so both cases take the same time.
const DUMMY = bcrypt.hashSync("no-such-user", 12);

export const POST = route(async (req) => {
  const input = await body(req, z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().max(200) }));
  await limit(`login:ip:${(await device()).ip}`, 50, 900);
  await limit(`login:email:${input.email}`, 10, 900);
  const user = await db.user.findUnique({ where: { email: input.email } });
  const ok = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY);
  if (!user || !ok || !user.active) throw new AppError("login_failed", "Wrong email or password.", 401);
  await clearLimit(`login:email:${input.email}`);
  await startUserSession(user.id);
  return { to: user.role === "SUPER_ADMIN" ? "/admin" : user.role === "OWNER" ? "/dashboard" : "/dashboard/redeem" };
});
