import { body, route } from "@/lib/api";
import { isDemoOtp } from "@/lib/env";
import { payoutAnswer } from "@/lib/payout-input";
import { settleUpi } from "@/lib/points";
import { apiOwner } from "@/lib/session";

export const PATCH = route(async (req, { id }) => {
  const user = await apiOwner();
  const i = await body(req, payoutAnswer);
  await settleUpi({ userId: user.id, merchantId: user.merchantId, demo: isDemoOtp() }, id, i.action === "paid" ? "PAID" : "REJECTED", i.action === "paid" ? i.reference : i.reason);
});
