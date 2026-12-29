import { body, route } from "@/lib/api";
import { db } from "@/lib/db";
import { payoutAnswer } from "@/lib/payout-input";
import { settleUpi } from "@/lib/points";
import { apiAdmin } from "@/lib/session";

export const PATCH = route(async (req, { id }) => {
  const admin = await apiAdmin();
  const i = await body(req, payoutAnswer);
  const note = i.action === "paid" ? i.reference : i.reason;
  const r = await settleUpi({ userId: admin.id }, id, i.action === "paid" ? "PAID" : "REJECTED", note);
  await db.auditLog.create({ data: { actorId: admin.id, merchantId: r.merchantId, action: `payout.${i.action}`, detail: `₹${r.valuePaise / 100} ${r.code}${note ? `, ${note}` : ""}` } });
});
