import { createHmac, randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { db } from "@/lib/db";
import { pgConfig } from "@/lib/pg-config";
import { requestOtp, verifyOtp } from "@/lib/otp";
import { normalizePhone } from "@/lib/phone";
import { activatePlan, assertWithinPlan } from "@/lib/plans";
import { limit } from "@/lib/rate-limit";
import { checkoutSignatureOk, markPaid, webhookSignatureOk } from "@/lib/razorpay";
import { exportRows, overview, series, toCsv } from "@/lib/reports";
import { stickerPdf } from "@/lib/stickers";
import { claimQr } from "@/lib/points";
import { addDays, istDate, istMonthStart } from "@/lib/time";
import { customer, device, outcomes, shop } from "./helpers";

const phone = () => "+91" + String(6e9 + Math.floor(Math.random() * 3.9e9));

describe("phone numbers", () => {
  it.each([
    ["91", "98765 43210", "+919876543210"], ["91", "+91 9876543210", "+919876543210"], ["91", "09876543210", "+919876543210"],
    ["91", "9198765432", "+919198765432"], ["971", "050 123 4567", "+971501234567"], ["91", "12345", null], ["1", "2025550100", null],
  ])("%s %s", (dial, input, out) => expect(normalizePhone(dial, input)).toBe(out));
});

describe("OTP", () => {
  it("logs in once per code", async () => {
    const p = phone(); const { devCode } = await requestOtp(p, device());
    expect((await verifyOtp(p, devCode!)).phone).toBe(p);
    await expect(verifyOtp(p, devCode!)).rejects.toMatchObject({ code: "otp_expired" });
  });
  it("locks a code after five wrong tries, even in parallel", async () => {
    const p = phone(); const { devCode } = await requestOtp(p, device());
    const wrong = devCode === "000000" ? "000001" : "000000";
    const r = await outcomes(Array.from({ length: 9 }, () => verifyOtp(p, wrong)));
    expect(r.codes.filter((c) => c === "otp_wrong")).toHaveLength(5);
    await expect(verifyOtp(p, devCode!)).rejects.toMatchObject({ code: "otp_expired" });
  });
  it("limits how many codes one number can request", async () => {
    const p = phone();
    const r = await outcomes(Array.from({ length: 6 }, () => requestOtp(p, device())));
    expect(r).toEqual({ ok: 3, codes: ["rate_limited", "rate_limited", "rate_limited"] });
  });
});

describe("database", () => {
  it("keeps every table closed to Supabase's public API", async () => {
    const open = await db.$queryRaw`SELECT relname FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'r' AND NOT relrowsecurity`;
    expect(open).toEqual([]);
  });
  it("leaves no prepared statements behind, which the port 6543 pooler does not support", async () => {
    await db.$transaction(async (tx) => {
      await tx.plan.findMany();
      await tx.merchant.count({ where: { city: "x" } });
      expect(await tx.$queryRaw`SELECT name FROM pg_prepared_statements`).toEqual([]);
    });
  });
  it("checks Supabase's certificate, even if the address carries an sslmode", () => {
    const c = pgConfig("postgresql://u:p@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?sslmode=require&pgbouncer=true");
    expect(c.connectionString).toBe("postgresql://u:p@aws-0-ap-south-1.pooler.supabase.com:6543/postgres?pgbouncer=true");
    expect(c.ssl).toMatchObject({ ca: expect.stringContaining("BEGIN CERTIFICATE") });
    expect(pgConfig("postgresql://u:p@localhost:5432/x").ssl).toBeUndefined();
  });
});

describe("OTP on the live site", () => {
  const live = async (provider: string) => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("OTP_PROVIDER", provider);
    return import("@/lib/otp");
  };
  it("shows codes only when demo mode is switched on", async () => {
    try {
      const p = phone();
      const demo = await live("demo");
      const { devCode } = await demo.requestOtp(p, device());
      expect(devCode).toMatch(/^\d{6}$/);
      expect((await demo.verifyOtp(p, devCode!)).phone).toBe(p);
      await expect((await live("console")).requestOtp(phone(), device())).rejects.toMatchObject({ code: "otp_unavailable" });
    } finally {
      vi.unstubAllEnvs();
      vi.resetModules();
    }
  });
});

describe("rate limit", () => {
  it("is exact under load and resets after its window", async () => {
    const key = randomUUID();
    expect((await outcomes(Array.from({ length: 30 }, () => limit(key, 10, 60)))).ok).toBe(10);
    await db.rateLimit.update({ where: { key }, data: { resetAt: new Date(Date.now() - 1000) } });
    await expect(limit(key, 10, 60)).resolves.toBeUndefined();
  });
});

describe("plans and payments", () => {
  it("holds the monthly QR limit when batches are created in parallel", async () => {
    const s = await shop();
    const make = () => db.$transaction(async (tx) => {
      await assertWithinPlan(tx, s.merchant.id, { qr: 40 });
      await tx.qrBatch.create({ data: { merchantId: s.merchant.id, productId: s.product.id, quantity: 40 } });
    });
    expect((await outcomes([make(), make(), make(), make()])).ok).toBe(2);
  });
  it("stops new work on an expired plan", async () => {
    const s = await shop({ planEndsAt: new Date(Date.now() - 1) });
    await expect(db.$transaction((tx) => assertWithinPlan(tx, s.merchant.id, { products: 1 }))).rejects.toMatchObject({ code: "plan_expired" });
  });
  it("activates once when the browser and the webhook both report payment", async () => {
    const s = await shop(); const order = `order_${randomUUID()}`;
    await db.payment.create({ data: { merchantId: s.merchant.id, planTier: "BASIC", amountPaise: 99900, razorpayOrderId: order } });
    await Promise.all([markPaid(order, order + "p"), markPaid(order, order + "p")]);
    expect(await db.subscription.count({ where: { merchantId: s.merchant.id } })).toBe(1);
    const m = await db.merchant.findUniqueOrThrow({ where: { id: s.merchant.id } });
    expect(m.planTier).toBe("BASIC");
    expect(Math.round((m.planEndsAt.getTime() - Date.now()) / 864e5)).toBe(365);
    const renewed = await db.$transaction((tx) => activatePlan(tx, m, "BASIC"));
    expect(renewed.planEndsAt).toEqual(addDays(m.planEndsAt, 365));
  });
  it("checks Razorpay signatures", () => {
    const sig = (k: string, d: string) => createHmac("sha256", k).update(d).digest("hex");
    expect(checkoutSignatureOk("o", "p", sig("rzp-secret", "o|p"))).toBe(true);
    expect(checkoutSignatureOk("o", "q", sig("rzp-secret", "o|p"))).toBe(false);
    expect(webhookSignatureOk("{}", sig("rzp-webhook", "{}"))).toBe(true);
    expect(webhookSignatureOk("{}", "")).toBe(false);
  });
});

describe("reports", () => {
  it("counts today's scan in every period and fills empty days", async () => {
    const s = await shop(); const c = await customer();
    await claimQr((await s.sticker()).token, c.id, device()); await s.sticker();
    for (const [p, n] of [["day", 30], ["week", 12], ["month", 12]] as const) {
      const rows = await series(s.merchant.id, p);
      expect(rows).toHaveLength(n);
      expect(rows.at(-1)).toMatchObject({ scans: 1, issued: 500, redeemed: 0 });
      if (p === "day") expect(rows.at(-1)!.date).toBe(istDate());
    }
    expect(await overview(s.merchant.id)).toMatchObject({ generated: 2, scanned: 1, pending: 1, issued: 500, redeemed: 0 });
    expect((await exportRows(s.merchant.id, "scans", istDate(), istDate())).rows).toHaveLength(1);
    expect((await exportRows(s.merchant.id, "scans", "2020-01-01", "2020-01-02")).rows).toHaveLength(0);
  });
  it("neutralises spreadsheet formulas and quotes CSV", () => {
    expect(toCsv(["a"], [["=1+1"], ['x"y,z'], ["+919876543210"], [null]])).toBe('\uFEFFa\r\n\'=1+1\r\n"x""y,z"\r\n+919876543210\r\n');
  });
  it("uses Indian time for month boundaries", () => {
    expect(istMonthStart(new Date("2026-03-31T19:00:00Z")).toISOString()).toBe("2026-03-31T18:30:00.000Z");
  });
});

describe("sticker PDF", () => {
  it.each(["s", "m", "l", "xl"] as const)("makes a %s sheet", async (size) => {
    const pdf = await stickerPdf({ size, merchant: "അമ്മ Bakery", product: "കോഴിക്കോടൻ ഹൽവ", codes: Array.from({ length: 100 }, (_, i) => ({ nonce: "AAAAAAAAAAAAAAAA", serial: i + 1 })) });
    expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  });
});
