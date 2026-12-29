import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { assertWithinPlan } from "@/lib/plans";
import { parseProduct } from "@/lib/product-input";
import { apiOwner } from "@/lib/session";

export const POST = route(async (req) => {
  const { merchantId } = await apiOwner();
  const data = await parseProduct(await req.json(), merchantId);
  await db.$transaction(async (tx) => {
    await assertWithinPlan(tx, merchantId, { products: 1 });
    await tx.product.create({ data: { ...data, merchantId } });
  });
});
