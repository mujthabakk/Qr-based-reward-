import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { apiOwner } from "@/lib/session";

export const PATCH = route(async (_req, { id }) => {
  const { merchantId } = await apiOwner();
  await db.fraudAlert.updateMany({ where: { id, merchantId, resolvedAt: null }, data: { resolvedAt: new Date() } });
});
