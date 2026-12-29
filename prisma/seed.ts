/** Plans, the first super admin, and a small demo shop. Safe to run again: it only adds what is missing. */
import { randomBytes, randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { db } from "./client";
import { seedPlans } from "./plans";

const DAY = 86_400_000;

async function admin() {
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) throw new Error("Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first");
  if (password.startsWith("change-me") || password.length < 8) throw new Error("Choose a real ADMIN_PASSWORD in .env (8 or more characters)");
  if (await db.user.findUnique({ where: { email } })) return console.log(`Super admin ${email} already exists; the password was not changed.`);
  await db.user.create({ data: { email, name: "Super Admin", role: "SUPER_ADMIN", passwordHash: await bcrypt.hash(password, 12) } });
  console.log(`Super admin created: ${email}`);
}

/** 1 merchant, 3 products, 20 QR codes, 2 customers who have each scanned one. */
async function demo() {
  const email = "demo@scankitti.test";
  if (await db.user.findUnique({ where: { email } })) return console.log("Demo shop already exists.");
  // Random by default: this seed also runs on the live database, where a known password would be an open door.
  const password = process.env.DEMO_PASSWORD || randomBytes(6).toString("hex");
  const pin = String(randomInt(1000, 10_000));
  const now = new Date();
  const [passwordHash, pinHash] = await Promise.all([bcrypt.hash(password, 12), bcrypt.hash(pin, 12)]);

  await db.$transaction(async (tx) => {
    const endsAt = new Date(now.getTime() + 365 * DAY);
    const m = await tx.merchant.create({
      data: {
        name: "ScanKitti Demo Shop", phone: "+919000000000", city: "Kochi", planTier: "BASIC", planEndsAt: endsAt,
        users: { create: { email, name: "Demo Owner", role: "OWNER", passwordHash, pinHash } },
        subscriptions: { create: { planTier: "BASIC", startsAt: now, endsAt } },
      },
    });
    const customers = [];
    for (const [phone, name] of [["+919000000001", "Demo Customer 1"], ["+919000000002", "Demo Customer 2"]]) {
      customers.push(await tx.customer.upsert({ where: { phone }, create: { phone, name }, update: {} }));
    }
    const products = [["Product A", 100, 7], ["Product B", 250, 7], ["ഹൽവ 500g", 500, 6]] as const;
    for (const [i, [name, points, quantity]] of products.entries()) {
      const product = await tx.product.create({ data: { merchantId: m.id, name, points } });
      const batch = await tx.qrBatch.create({ data: { merchantId: m.id, productId: product.id, quantity, note: "Demo" } });
      const customer = customers[i];
      await tx.qrCode.createMany({
        data: Array.from({ length: quantity }, (_, n) => ({
          nonce: randomBytes(12).toString("base64url"), serial: n + 1, merchantId: m.id, productId: product.id, batchId: batch.id,
          ...(customer && n === 0 && { status: "USED" as const, usedAt: now, customerId: customer.id, points, userAgent: "Demo" }),
        })),
      });
      if (customer) {
        await tx.wallet.create({
          data: {
            merchantId: m.id, customerId: customer.id, balance: points,
            entries: { create: { type: "EARN", points, remaining: points, label: name, expiresAt: endsAt } },
          },
        });
      }
    }
  }, { timeout: 30_000 });
  console.log(`Demo shop created. Write these down, they are not shown again:\n  email     ${email}\n  password  ${password}\n  PIN       ${pin}`);
}

async function main() {
  await seedPlans(db);
  console.log("Plans ready.");
  await admin();
  if (process.env.SEED_DEMO !== "false") await demo();
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => db.$disconnect());
