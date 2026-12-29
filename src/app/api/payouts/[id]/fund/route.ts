import { route } from "@/lib/api";
import { fundRequest } from "@/lib/balance";
import { db } from "@/lib/db";
import { apiOwner } from "@/lib/session";

export const POST = route(async (_req, { id }) => {
  const { merchantId } = await apiOwner();
  await db.$transaction((tx) => fundRequest(tx, merchantId, id));
});
