import { z } from "zod";
import { body, int, optionalText, route, text } from "@/lib/api";
import { addToBalance } from "@/lib/balance";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { activatePlan } from "@/lib/plans";
import { apiAdmin } from "@/lib/session";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("block"), reason: optionalText(200) }),
  z.object({ action: z.literal("unblock") }),
  z.object({ action: z.literal("kyc_verify") }),
  z.object({ action: z.literal("kyc_reject"), reason: text(200, "Reason") }),
  z.object({ action: z.literal("return_balance"), rupees: int(1, 10_000_000, "Amount"), reference: text(60, "Bank reference") }),
  z.object({ action: z.literal("kind"), kind: z.enum(["PRODUCT", "SERVICE"]) }),
  z.object({ action: z.literal("grant"), tier: z.enum(["TRIAL", "BASIC", "GROWTH", "PRO"]) }),
]);

export const PATCH = route(async (req, { id }) => {
  const admin = await apiAdmin();
  const i = await body(req, schema);
  const merchant = await db.merchant.findUniqueOrThrow({ where: { id } });
  await db.$transaction(async (tx) => {
    if (i.action === "grant") await activatePlan(tx, merchant, i.tier);
    else if (i.action === "kind") await tx.merchant.update({ where: { id }, data: { kind: i.kind } });
    else if (i.action === "return_balance") await addToBalance(tx, id, { type: "RETURN", amountPaise: -i.rupees * 100, label: `Sent to your bank, ${i.reference}`, dedupeKey: `return:${id}:${i.reference}` });
    else if (i.action === "kyc_verify" || i.action === "kyc_reject") {
      const { count } = await tx.merchantKyc.updateMany({ where: { merchantId: id, status: "SUBMITTED" }, data: { status: i.action === "kyc_verify" ? "VERIFIED" : "REJECTED", reason: i.action === "kyc_reject" ? i.reason : null, reviewedAt: new Date() } });
      if (!count) throw new AppError("kyc_changed", "There are no details waiting for review. Refresh the page.", 409);
    } else await tx.merchant.update({ where: { id }, data: i.action === "block" ? { status: "BLOCKED", blockedReason: i.reason } : { status: "ACTIVE", blockedReason: null } });
    await tx.auditLog.create({ data: { actorId: admin.id, merchantId: id, action: `merchant.${i.action}`, detail: i.action === "grant" ? i.tier : i.action === "kind" ? i.kind : i.action === "return_balance" ? `₹${i.rupees}, ${i.reference}` : "reason" in i ? i.reason : null } });
  });
});
