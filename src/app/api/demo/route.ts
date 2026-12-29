import { z } from "zod";
import { body, optionalText, route, text } from "@/lib/api";
import { db } from "@/lib/db";
import { limit } from "@/lib/rate-limit";
import { device } from "@/lib/request";

export const POST = route(async (req) => {
  const data = await body(req, z.object({
    name: text(80, "Name"), phone: z.string().trim().regex(/^[+\d][\d\s-]{7,19}$/, "Enter a valid phone number"),
    business: text(120, "Business name"), city: optionalText(60), message: optionalText(1000),
  }));
  await limit(`demo:${(await device()).ip}`, 5, 3600);
  await db.demoRequest.create({ data });
});
