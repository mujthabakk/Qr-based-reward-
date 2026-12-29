import bcrypt from "bcryptjs";
import { z } from "zod";
import { body, route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { raiseAlert } from "@/lib/fraud";
import { completeRedemption } from "@/lib/points";
import { clearLimit, hit } from "@/lib/rate-limit";
import { redemptionCode } from "@/lib/redeem-input";
import { apiMember } from "@/lib/session";

const MAX_WRONG_PINS = 5;

export const POST = route(async (req) => {
  const user = await apiMember();
  const { code, pin } = await body(req, z.object({ code: redemptionCode, pin: z.string().max(6) }));
  if (!user.pinHash) throw new AppError("pin_missing", "Set your PIN on the Staff page first.");
  // Counted before checking, so parallel guesses cannot exceed the limit.
  const tries = await hit(`pin:${user.id}`, 900);
  if (tries > MAX_WRONG_PINS) {
    await raiseAlert({ merchantId: user.merchantId, type: "PIN_FAILURES", subject: user.id, message: `${user.name} entered a wrong PIN too many times.` });
    throw new AppError("pin_locked", "Too many wrong PINs. Wait 15 minutes, or ask the owner to set a new PIN.", 429);
  }
  if (!(await bcrypt.compare(pin, user.pinHash))) throw new AppError("pin_wrong", "Wrong PIN.", 403);
  await clearLimit(`pin:${user.id}`);
  return completeRedemption(user.merchantId, user.id, code);
});
