import { route } from "@/lib/api";
import { fundRequest } from "@/lib/balance";
import { db } from "@/lib/db";
import { paymentsOn } from "@/lib/env";
import { AppError } from "@/lib/errors";
import { apiOwner } from "@/lib/session";

export const POST = route(async (_req, { id }) => {
  const { merchantId } = await apiOwner();
  if (!paymentsOn()) throw new AppError("payments_off", "This is switched off.", 404);
  await db.$transaction((tx) => fundRequest(tx, merchantId, id));
});
