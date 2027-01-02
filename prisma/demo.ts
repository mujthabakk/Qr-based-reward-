/** Sample shop with 60 days of activity, for trying the dashboard. Never run on a live database. */
import { randomBytes, randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";
import type { Prisma } from "../src/generated/prisma/client";
import { db } from "./client";
import { seedPlans } from "./plans";

const DAY = 86_400_000;
const PLACES = ["Kozhikode", "Kozhikode", "Kozhikode", "Kondotty, Malappuram", "Kondotty, Malappuram", "Tirur, Malappuram", "Kakkanad, Ernakulam", null];
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Demo data is for development only");
  await seedPlans(db);
  if (await db.user.findUnique({ where: { email: "owner@demo.test" } })) return console.log("Demo shop already exists.");
  const passwordHash = await bcrypt.hash("demo1234", 10);
  const pinHash = await bcrypt.hash("1234", 10);
  const start = Date.now() - 60 * DAY;

  const m = await db.merchant.create({
    data: {
      name: "Demo Bakery", phone: "+919800000000", city: "Kozhikode", planTier: "GROWTH", conversionPoints: 1000, conversionPaise: 10_000, minRedeemPoints: 1000, planEndsAt: new Date(Date.now() + 300 * DAY),
      createdAt: new Date(start),
      users: { create: [
        { email: "owner@demo.test", name: "Demo Owner", role: "OWNER", passwordHash, pinHash },
        { email: "staff@demo.test", name: "Demo Staff", role: "STAFF", passwordHash, pinHash },
      ] },
    },
  });
  const staff = await db.user.findUniqueOrThrow({ where: { email: "staff@demo.test" } });
  const cat = await db.category.create({ data: { merchantId: m.id, name: "Snacks", points: 40 } });
  const products = [];
  for (const [name, points] of [["Banana Chips 250g", 100], ["കോഴിക്കോടൻ ഹൽവ 500g", 150], ["Plum Cake", 200], ["Achappam Pack", null]] as const) {
    products.push(await db.product.create({ data: { merchantId: m.id, name, points, categoryId: points ? null : cat.id } }));
  }
  const wallets = [];
  for (let i = 0; i < 24; i++) {
    const c = await db.customer.create({ data: { phone: `+9198000001${String(i).padStart(2, "0")}`, name: i % 4 ? `Demo Customer ${i + 1}` : null } });
    wallets.push({ ...(await db.wallet.create({ data: { customerId: c.id, merchantId: m.id } })), spent: 0, earned: 0 });
  }

  const codes: Prisma.QrCodeCreateManyInput[] = [];
  const entries: Prisma.PointsEntryCreateManyInput[] = [];
  for (const p of products) {
    const batch = await db.qrBatch.create({ data: { merchantId: m.id, productId: p.id, quantity: 200, createdAt: new Date(start) } });
    for (let s = 1; s <= 200; s++) {
      const nonce = randomBytes(12).toString("base64url");
      const base = { id: randomUUID(), nonce, serial: s, batchId: batch.id, productId: p.id, merchantId: m.id };
      if (Math.random() > 0.55) { codes.push(base); continue; }
      const w = pick(wallets);
      const at = new Date(start + Math.sqrt(Math.random()) * 60 * DAY);
      const points = p.points ?? cat.points;
      w.earned += points;
      codes.push({ ...base, status: "USED", usedAt: at, customerId: w.customerId, points, deviceId: `demo-${w.id}`, userAgent: "Demo phone" });
      entries.push({ walletId: w.id, type: "EARN", points, remaining: points, label: p.name, dedupeKey: `qr:${base.id}`, place: pick(PLACES), createdAt: at, expiresAt: new Date(at.getTime() + 365 * DAY) });
    }
  }
  await db.qrCode.createMany({ data: codes });
  await db.pointsEntry.createMany({ data: entries });

  for (const [i, w] of wallets.entries()) {
    if (w.earned >= 1000 && i % 2) {
      const at = new Date(Date.now() - Math.random() * 20 * DAY);
      const r = await db.redemption.create({ data: { merchantId: m.id, walletId: w.id, code: `DM${1000 + i}`, kind: "DISCOUNT", points: 1000, valuePaise: 10_000, status: "COMPLETED", completedAt: at, expiresAt: at, createdAt: at, staffId: staff.id } });
      await db.pointsEntry.create({ data: { walletId: w.id, type: "REDEEM", points: -1000, label: "discount", redemptionId: r.id, createdAt: at } });
      let left = 1000;
      for (const lot of await db.pointsEntry.findMany({ where: { walletId: w.id, remaining: { gt: 0 } }, orderBy: { expiresAt: "asc" } })) {
        const take = Math.min(left, lot.remaining);
        if (take) await db.pointsEntry.update({ where: { id: lot.id }, data: { remaining: { decrement: take } } });
        left -= take;
      }
      w.spent = 1000;
    }
    await db.wallet.update({ where: { id: w.id }, data: { balance: w.earned - w.spent } });
  }
  console.log("Demo shop ready. owner@demo.test / staff@demo.test, password demo1234, PIN 1234");
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => db.$disconnect());
