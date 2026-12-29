import { z } from "zod";
import { body, int, route } from "@/lib/api";
import { createRedemption } from "@/lib/points";
import { limit } from "@/lib/rate-limit";
import { apiCustomer } from "@/lib/session";

export const POST = route(async (req) => {
  const customer = await apiCustomer();
  const input = await body(req, z.object({ merchantId: z.string(), points: int(1, 100_000_000, "Points"), kind: z.enum(["DISCOUNT", "CASHBACK"]) }));
  await limit(`redeem:create:${customer.id}`, 20, 3600);
  const r = await createRedemption(customer.id, input.merchantId, input.points, input.kind);
  return { code: r.code };
});
