import { after } from "next/server";
import { z } from "zod";
import { body, route } from "@/lib/api";
import { checkDeviceVelocity } from "@/lib/fraud";
import { sendPointsCredited } from "@/lib/notify";
import { claimQr } from "@/lib/points";
import { limit } from "@/lib/rate-limit";
import { device } from "@/lib/request";
import { apiCustomer } from "@/lib/session";

export const POST = route(async (req) => {
  const customer = await apiCustomer();
  const { token } = await body(req, z.object({ token: z.string().max(64) }));
  const d = await device();
  await limit(`claim:customer:${customer.id}`, 20, 600);
  await limit(`claim:device:${d.deviceId}`, 20, 600);
  const result = await claimQr(token, customer.id, d);
  after(async () => {
    await checkDeviceVelocity(result.merchantId, d.deviceId);
    await sendPointsCredited(customer.phone, result.merchantName, result.total, result.balance);
  });
  return result;
});
