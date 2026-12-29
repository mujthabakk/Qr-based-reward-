import { z } from "zod";
import { body, int, optionalInt, route } from "@/lib/api";
import { db } from "@/lib/db";
import { apiAdmin } from "@/lib/session";

export const PATCH = route(async (req, params) => {
  const admin = await apiAdmin();
  const tier = z.enum(["TRIAL", "BASIC", "GROWTH", "PRO"]).parse(params.tier);
  const { priceRupees, ...i } = await body(req, z.object({
    priceRupees: int(0, 10_000_000, "Price"), durationDays: int(1, 3650, "Days"),
    maxProducts: optionalInt(1, 10_000_000, "Products"), maxQrPerMonth: optionalInt(1, 100_000_000, "QR codes"), maxCustomers: optionalInt(1, 100_000_000, "Customers"),
  }));
  await db.plan.update({ where: { tier }, data: { ...i, pricePaise: priceRupees * 100 } });
  await db.auditLog.create({ data: { actorId: admin.id, action: "plan.update", detail: JSON.stringify({ tier, priceRupees, ...i }) } });
});
