import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { apiAdmin } from "@/lib/session";

export const PATCH = route(async (_req, { id }) => {
  await apiAdmin();
  await db.demoRequest.update({ where: { id }, data: { handledAt: new Date() } });
});
