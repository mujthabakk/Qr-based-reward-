import bcrypt from "bcryptjs";
import { z } from "zod";
import { body, route } from "@/lib/api";
import { keyedHash } from "@/lib/crypto";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";

export const POST = route(async (req) => {
  const input = await body(req, z.object({
    token: z.string().max(100),
    password: z.string().min(8, "Use at least 8 characters").max(72, "Use at most 72 characters"),
  }));
  const tokenHash = keyedHash("reset", input.token);
  const passwordHash = await bcrypt.hash(input.password, 12);
  await db.$transaction(async (tx) => {
    const { count } = await tx.passwordReset.updateMany({ where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (!count) throw new AppError("reset_invalid", "This link has expired. Request a new one.");
    const { userId } = await tx.passwordReset.findUniqueOrThrow({ where: { tokenHash } });
    await tx.user.update({ where: { id: userId }, data: { passwordHash } });
    await tx.session.deleteMany({ where: { userId } });
  });
});
