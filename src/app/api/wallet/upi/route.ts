import { z } from "zod";
import { body, int, route } from "@/lib/api";
import { AppError } from "@/lib/errors";
import { requestUpi } from "@/lib/points";
import { limit } from "@/lib/rate-limit";
import { apiCustomer } from "@/lib/session";
import { UPI_ID } from "@/lib/upi";

export const POST = route(async (req) => {
  const customer = await apiCustomer();
  const i = await body(req, z.object({ merchantId: z.string(), points: int(1, 100_000_000, "Points"), upiId: z.string().max(200) }));
  const upiId = i.upiId.trim().toLowerCase();
  if (!UPI_ID.test(upiId)) throw new AppError("upi_invalid", "Enter a valid UPI ID, like name@okaxis.");
  await limit(`redeem:create:${customer.id}`, 20, 3600);
  await requestUpi(customer.id, i.merchantId, i.points, upiId);
});
