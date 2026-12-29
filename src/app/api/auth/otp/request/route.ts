import { z } from "zod";
import { body, route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { requestOtp } from "@/lib/otp";
import { normalizePhone } from "@/lib/phone";
import { device } from "@/lib/request";

export const POST = route(async (req) => {
  const input = await body(req, z.object({ dial: z.string().max(4), phone: z.string().max(20) }));
  const phone = normalizePhone(input.dial, input.phone);
  if (!phone) throw new AppError("phone_invalid", "Enter a valid mobile number.");
  return { ok: true, phone, ...(await requestOtp(phone, await device())) };
});
