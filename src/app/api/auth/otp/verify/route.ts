import { z } from "zod";
import { body, route } from "@/lib/api";
import { verifyOtp } from "@/lib/otp";
import { startCustomerSession } from "@/lib/session";

export const POST = route(async (req) => {
  const input = await body(req, z.object({ phone: z.string().regex(/^\+\d{10,15}$/), code: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit code") }));
  const customer = await verifyOtp(input.phone, input.code);
  await startCustomerSession(customer.id);
});
