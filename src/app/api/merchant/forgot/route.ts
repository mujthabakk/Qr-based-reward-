import { after } from "next/server";
import { z } from "zod";
import { body, route } from "@/lib/api";
import { keyedHash, randomToken } from "@/lib/crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { sendPasswordReset } from "@/lib/notify";
import { limit } from "@/lib/rate-limit";
import { device } from "@/lib/request";

export const POST = route(async (req) => {
  const { email } = await body(req, z.object({ email: z.email("Enter a valid email").trim().toLowerCase() }));
  await limit(`forgot:ip:${(await device()).ip}`, 20, 3600);
  await limit(`forgot:email:${email}`, 3, 3600);
  // Runs after the reply, so the answer does not reveal whether the account exists.
  after(async () => {
    const user = await db.user.findUnique({ where: { email } });
    if (!user?.active) return;
    const token = randomToken();
    await db.passwordReset.create({ data: { tokenHash: keyedHash("reset", token), userId: user.id, expiresAt: new Date(Date.now() + 3_600_000) } });
    await sendPasswordReset(email, `${env().NEXT_PUBLIC_APP_URL}/merchant/reset?token=${token}`);
  });
});
