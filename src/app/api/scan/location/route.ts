import { z } from "zod";
import { body, route } from "@/lib/api";
import { nearestPlace } from "@/lib/places";
import { savePlace } from "@/lib/points";
import { limit } from "@/lib/rate-limit";
import { apiCustomer } from "@/lib/session";

const Input = z.object({ claim: z.string().regex(/^(qr|purchase):[\w-]{1,60}$/), lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) });

/** Sent after the points are collected, if the customer allows it. Only the town is kept, not the exact position. */
export const POST = route(async (req) => {
  const customer = await apiCustomer();
  const { claim, lat, lng } = await body(req, Input);
  await limit(`place:customer:${customer.id}`, 30, 600);
  await savePlace(customer.id, claim, nearestPlace(lat, lng));
});
