import { z } from "zod";
import { body, optionalText, route } from "@/lib/api";
import { db } from "@/lib/db";
import { activatePlan } from "@/lib/plans";
import { apiAdmin } from "@/lib/session";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("block"), reason: optionalText(200) }),
  z.object({ action: z.literal("unblock") }),
  z.object({ action: z.literal("grant"), tier: z.enum(["TRIAL", "BASIC", "GROWTH", "PRO"]) }),
]);

export const PATCH = route(async (req, { id }) => {
  const admin = await apiAdmin();
  const i = await body(req, schema);
  const merchant = await db.merchant.findUniqueOrThrow({ where: { id } });
  await db.$transaction(async (tx) => {
    if (i.action === "grant") await activatePlan(tx, merchant, i.tier);
    else await tx.merchant.update({ where: { id }, data: i.action === "block" ? { status: "BLOCKED", blockedReason: i.reason } : { status: "ACTIVE", blockedReason: null } });
    await tx.auditLog.create({ data: { actorId: admin.id, merchantId: id, action: `merchant.${i.action}`, detail: i.action === "grant" ? i.tier : i.action === "block" ? i.reason : null } });
  });
});
