import { z } from "zod";
import { body, route } from "@/lib/api";
import { maskPhone } from "@/lib/format";
import { findRedemption } from "@/lib/points";
import { limit } from "@/lib/rate-limit";
import { redemptionCode } from "@/lib/redeem-input";
import { apiMember } from "@/lib/session";

export const POST = route(async (req) => {
  const user = await apiMember();
  const { code } = await body(req, z.object({ code: redemptionCode }));
  await limit(`redeem:lookup:${user.id}`, 60, 600);
  const r = await findRedemption(user.merchantId, code);
  return { code, kind: r.kind, points: r.points, valuePaise: r.valuePaise, name: r.wallet.customer.name, phone: maskPhone(r.wallet.customer.phone) };
});
