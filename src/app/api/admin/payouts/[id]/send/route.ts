import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { sendPayout } from "@/lib/razorpayx";
import { apiAdmin } from "@/lib/session";

export const POST = route(async (_req, { id }) => {
  const admin = await apiAdmin();
  await sendPayout(id, admin.id);
  const r = await db.redemption.findUniqueOrThrow({ where: { id } });
  await db.auditLog.create({ data: { actorId: admin.id, merchantId: r.merchantId, action: "payout.send", detail: `₹${r.valuePaise / 100} ${r.code}, attempt ${r.payoutAttempt}, ${r.payoutStatus ?? r.status}` } });
});
