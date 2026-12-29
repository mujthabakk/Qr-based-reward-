import { z } from "zod";
import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { apiOwner } from "@/lib/session";

export const PATCH = route(async (req, { id }) => {
  const { merchantId } = await apiOwner();
  const data = await body(req, z.object({ active: z.boolean() }));
  const { count } = await db.campaign.updateMany({ where: { id, merchantId }, data });
  if (!count) throw new AppError("not_found", "Campaign not found.", 404);
});
