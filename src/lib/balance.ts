import "server-only";
import type { BalanceType, Redemption } from "@/generated/prisma/client";
import type { Tx } from "./db";
import { AppError } from "./errors";

type Change = { type: BalanceType; amountPaise: number; label: string; dedupeKey: string };

/** The only way a shop's reward balance changes. The condition stops parallel payouts taking it below zero. */
async function change(tx: Tx, merchantId: string, c: Change) {
  const { count } = await tx.merchant.updateMany({
    where: { id: merchantId, ...(c.amountPaise < 0 && { balancePaise: { gte: -c.amountPaise } }) },
    data: { balancePaise: { increment: c.amountPaise } },
  });
  if (count) await tx.balanceEntry.create({ data: { merchantId, ...c } });
  return count > 0;
}

export async function addToBalance(tx: Tx, merchantId: string, c: Change) {
  if (await tx.balanceEntry.findUnique({ where: { dedupeKey: c.dedupeKey } })) throw new AppError("already_recorded", "This has already been recorded.", 409);
  if (!(await change(tx, merchantId, c))) throw new AppError("balance_low", "The reward balance is not enough.", 409);
}

/** Moves a waiting UPI request onto the shop's balance. False when there is not enough money. */
export async function setAside(tx: Tx, r: Pick<Redemption, "id" | "merchantId" | "valuePaise" | "code">) {
  if (!(await change(tx, r.merchantId, { type: "PAYOUT", amountPaise: -r.valuePaise, label: `UPI ${r.code}`, dedupeKey: `payout:${r.id}` }))) return false;
  await tx.redemption.update({ where: { id: r.id }, data: { fromBalance: true } });
  return true;
}

/** The shop chooses to pay an older request from its balance. */
export async function fundRequest(tx: Tx, merchantId: string, id: string) {
  await tx.$queryRaw`SELECT 1 FROM "Redemption" WHERE "id" = ${id} FOR UPDATE`;
  const r = await tx.redemption.findFirst({ where: { id, merchantId, kind: "UPI", status: "REQUESTED", fromBalance: false } });
  if (!r) throw new AppError("already_settled", "This request has already been answered. Refresh the page.", 409);
  if (!(await setAside(tx, r))) throw new AppError("balance_low", "Your reward balance is not enough. Add money first.", 409);
}
