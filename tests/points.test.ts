import { randomUUID } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { fundRequest } from "@/lib/balance";
import { newNonce, seal, signQr, unseal, verifyQr } from "@/lib/crypto";
import { db } from "@/lib/db";
import * as envModule from "@/lib/env";
import { recordScan } from "@/lib/fraud";
import { awardBirthdays, campaignBonuses, claimQr, completeRedemption, createRedemption, expireWallet, requestUpi, settleUpi } from "@/lib/points";
import { kycInput } from "@/lib/kyc-input";
import { createOrder, markPaid } from "@/lib/razorpay";
import { exportRows, overview, purchaseOverview, series } from "@/lib/reports";
import { addDays } from "@/lib/time";
import { UPI_ID, upiLink } from "@/lib/upi";
import { customer, device, ledgerAgrees, outcomes, shop, walletOf } from "./helpers";

describe("QR signature", () => {
  it("accepts genuine codes and rejects altered ones", () => {
    const token = signQr(newNonce());
    expect(token).toHaveLength(32);
    expect(verifyQr(token)).toBe(token.slice(0, 16));
    for (let i = 0; i < 31; i++) {
      const bad = token.slice(0, i) + (token[i] === "A" ? "B" : "A") + token.slice(i + 1);
      expect(verifyQr(bad)).toBeNull();
    }
    expect(verifyQr("")).toBeNull();
    expect(verifyQr(token + "x")).toBeNull();
  });
});

const funded = async (stickers = 3, over = {}) => {
  const s = await shop(over); const c = await customer();
  for (let i = 0; i < stickers; i++) await claimQr((await s.sticker()).token, c.id, device());
  return { ...s, c, m: s.merchant.id };
};

describe("claiming a sticker", () => {
  it("credits points and records who, when and from which device", async () => {
    const s = await shop(); const c = await customer(); const qr = await s.sticker(); const d = device();
    const r = await claimQr(qr.token, c.id, d);
    expect(r).toMatchObject({ total: 500, balance: 500, valuePaise: 5000 });
    expect(await db.qrCode.findUnique({ where: { id: qr.id } })).toMatchObject({ status: "USED", customerId: c.id, deviceId: d.deviceId, ip: "1.2.3.4", points: 500, usedAt: expect.any(Date) });
  });

  it("pays out once when many people claim at the same moment", async () => {
    const s = await shop(); const qr = await s.sticker();
    const people = await Promise.all(Array.from({ length: 20 }, () => customer()));
    const r = await outcomes(people.map((p) => claimQr(qr.token, p.id, device())));
    expect(r.ok).toBe(1);
    expect(new Set(r.codes)).toEqual(new Set(["qr_used"]));
    const total = await db.wallet.aggregate({ where: { merchantId: s.merchant.id }, _sum: { balance: true } });
    expect(total._sum.balance).toBe(500);
  });

  it("keeps the balance right when one person claims many stickers in parallel", async () => {
    const s = await shop(); const c = await customer();
    const qrs = await Promise.all(Array.from({ length: 12 }, () => s.sticker()));
    const r = await outcomes(qrs.map((q) => claimQr(q.token, c.id, device())));
    expect(r).toEqual({ ok: 12, codes: [] });
    expect((await walletOf(c.id, s.merchant.id)).balance).toBe(6000);
    expect(await ledgerAgrees(c.id, s.merchant.id)).toBe(true);
  });

  it("refuses cancelled stickers and blocked shops, without using the sticker up", async () => {
    const s = await shop(); const c = await customer(); const a = await s.sticker(); const b = await s.sticker();
    await db.qrCode.update({ where: { id: a.id }, data: { status: "VOID" } });
    await expect(claimQr(a.token, c.id, device())).rejects.toMatchObject({ code: "qr_invalid" });
    await db.merchant.update({ where: { id: s.merchant.id }, data: { status: "BLOCKED" } });
    await expect(claimQr(b.token, c.id, device())).rejects.toMatchObject({ code: "shop_unavailable" });
    expect((await db.qrCode.findUniqueOrThrow({ where: { id: b.id } })).status).toBe("UNUSED");
  });

  it("falls back to category points and adds live campaigns only", async () => {
    const s = await shop(); const c = await customer();
    const cat = await db.category.create({ data: { merchantId: s.merchant.id, name: "C", points: 80 } });
    await db.product.update({ where: { id: s.product.id }, data: { points: null, categoryId: cat.id } });
    const now = Date.now();
    const live = { merchantId: s.merchant.id, startsAt: new Date(now - 1000), endsAt: new Date(now + 1e6) };
    await db.campaign.createMany({ data: [
      { ...live, type: "MULTIPLIER", name: "2x", multiplierPct: 200 },
      { ...live, type: "FLAT_BONUS", name: "+5", bonusPoints: 5 },
      { ...live, type: "FLAT_BONUS", name: "off", bonusPoints: 1000, active: false },
      { ...live, type: "FLAT_BONUS", name: "past", bonusPoints: 1000, endsAt: new Date(now - 500) },
      { ...live, type: "BIRTHDAY", name: "bday", bonusPoints: 1000 },
    ] });
    expect((await claimQr((await s.sticker()).token, c.id, device())).total).toBe(165);
    expect(await ledgerAgrees(c.id, s.merchant.id)).toBe(true);
  });

  it("uses the best multiplier rather than stacking them", () => {
    const m = (id: string, multiplierPct: number) => ({ id, name: id, type: "MULTIPLIER" as const, multiplierPct, bonusPoints: null });
    expect(campaignBonuses(100, [m("a", 150), m("b", 300)])).toEqual([{ campaignId: "b", label: "b", points: 200 }]);
  });
});

describe("redeeming", () => {

  it("enforces the minimum and the balance", async () => {
    const f = await funded();
    await expect(createRedemption(f.c.id, f.m, 999, "DISCOUNT")).rejects.toMatchObject({ code: "below_minimum" });
    await expect(createRedemption(f.c.id, f.m, 1501, "DISCOUNT")).rejects.toMatchObject({ code: "not_enough_points" });
  });

  it("starts a new shop at 1 point = ₹1", async () => {
    const m = await db.merchant.create({ data: { name: "New", phone: "+919800000000", city: "Kochi", planEndsAt: new Date() } });
    expect(m).toMatchObject({ conversionPoints: 1, conversionPaise: 100, minRedeemPoints: 100 });
  });

  it("uses a scanned product's own minimum, the lowest when there are several", async () => {
    const f = await funded(); // 1500 points, shop minimum 1000, 1000 points = ₹100
    const redeem = (points: number) => createRedemption(f.c.id, f.m, points, "DISCOUNT");
    const set = (id: string, data: object) => db.product.update({ where: { id }, data });
    await set(f.product.id, { minRedeemPaise: 12_000 });
    await expect(redeem(1199)).rejects.toMatchObject({ code: "below_minimum" });
    await expect(requestUpi(f.c.id, f.m, 1199, "asha@okaxis")).rejects.toMatchObject({ code: "below_minimum" });
    expect((await redeem(1200)).valuePaise).toBe(12_000);
    await set(f.product.id, { minRedeemPaise: 5_000 });
    expect((await redeem(500)).valuePaise).toBe(5_000);

    const other = await db.product.create({ data: { merchantId: f.m, name: "Product B", points: 1, minRedeemPaise: 14_000 } });
    expect((await redeem(500)).points).toBe(500); // not scanned by this customer
    const { id } = await f.sticker();
    await db.qrCode.update({ where: { id }, data: { productId: other.id, status: "USED", customerId: f.c.id } });
    expect((await redeem(500)).points).toBe(500); // a higher minimum changes nothing
    await set(other.id, { minRedeemPaise: 100 });
    expect((await redeem(10)).valuePaise).toBe(100);
    await expect(redeem(9)).rejects.toMatchObject({ code: "below_minimum" });
    await set(other.id, { archivedAt: new Date() });
    await expect(redeem(499)).rejects.toMatchObject({ code: "below_minimum" });
    expect((await redeem(500)).points).toBe(500);
  });

  it("rounds the product minimum up, so it is never worth less than the amount", async () => {
    const f = await funded(3, { conversionPoints: 300, conversionPaise: 10_000 });
    await db.product.update({ where: { id: f.product.id }, data: { minRedeemPaise: 1_000 } });
    await expect(createRedemption(f.c.id, f.m, 29, "DISCOUNT")).rejects.toMatchObject({ code: "below_minimum" });
    expect((await createRedemption(f.c.id, f.m, 30, "DISCOUNT")).valuePaise).toBe(1_000);
  });

  it("deducts once even if the code is confirmed many times at once", async () => {
    const f = await funded();
    const r = await createRedemption(f.c.id, f.m, 1000, "DISCOUNT");
    expect(r.valuePaise).toBe(10_000);
    const out = await outcomes(Array.from({ length: 10 }, () => completeRedemption(f.m, f.staff.id, r.code)));
    expect(out.ok).toBe(1);
    expect((await walletOf(f.c.id, f.m)).balance).toBe(500);
    expect(await ledgerAgrees(f.c.id, f.m)).toBe(true);
  });

  it("cancels the older code, and keeps codes private to the shop", async () => {
    const f = await funded(); const other = await shop();
    const a = await createRedemption(f.c.id, f.m, 1000, "DISCOUNT");
    const b = await createRedemption(f.c.id, f.m, 1200, "CASHBACK");
    await expect(completeRedemption(f.m, f.staff.id, a.code)).rejects.toMatchObject({ code: "code_invalid" });
    await expect(completeRedemption(other.merchant.id, other.staff.id, b.code)).rejects.toMatchObject({ code: "code_invalid" });
    await db.redemption.update({ where: { id: b.id }, data: { expiresAt: new Date(Date.now() - 1) } });
    await expect(completeRedemption(f.m, f.staff.id, b.code)).rejects.toMatchObject({ code: "code_expired" });
  });

  it("spends the points that expire soonest, and expires only what is left", async () => {
    const f = await funded(3);
    const entries = (await walletOf(f.c.id, f.m)).entries;
    await db.pointsEntry.update({ where: { id: entries[2].id }, data: { expiresAt: addDays(new Date(), 1) } });
    const r = await createRedemption(f.c.id, f.m, 1000, "DISCOUNT");
    await completeRedemption(f.m, f.staff.id, r.code);
    expect((await db.pointsEntry.findUniqueOrThrow({ where: { id: entries[2].id } })).remaining).toBe(0);
    await db.pointsEntry.updateMany({ where: { walletId: entries[0].walletId, remaining: { gt: 0 } }, data: { expiresAt: new Date(Date.now() - 1) } });
    await Promise.all([expireWallet(entries[0].walletId), expireWallet(entries[0].walletId)]);
    expect((await walletOf(f.c.id, f.m)).balance).toBe(0);
    expect(await ledgerAgrees(f.c.id, f.m)).toBe(true);
  });

  it("leaves the code unused when points expired after it was made", async () => {
    const f = await funded(2);
    const r = await createRedemption(f.c.id, f.m, 1000, "DISCOUNT");
    await db.pointsEntry.updateMany({ where: { wallet: { customerId: f.c.id } }, data: { expiresAt: new Date(Date.now() - 1) } });
    await expect(completeRedemption(f.m, f.staff.id, r.code)).rejects.toMatchObject({ code: "not_enough_points" });
    expect((await db.redemption.findUniqueOrThrow({ where: { id: r.id } })).status).toBe("PENDING");
  });
});

describe("purchase QR", () => {
  const setup = async (over = {}) => {
    const s = await shop({ kind: "SERVICE", conversionPoints: 1, conversionPaise: 100, minRedeemPoints: 100 });
    const nonce = newNonce();
    const q = await db.purchaseQr.create({ data: { merchantId: s.merchant.id, amountPaise: 1_000_000, points: 700, nonce, ...over } });
    return { ...s, m: s.merchant.id, q, token: signQr(nonce) };
  };
  const later = (id: string) => db.pointsEntry.updateMany({ where: { purchaseQrId: id }, data: { createdAt: new Date(Date.now() - 61_000) } });

  it("pays every customer, and the same customer again on a later purchase", async () => {
    const f = await setup(); const [a, b] = [await customer(), await customer()];
    expect(await claimQr(f.token, a.id, device())).toMatchObject({ total: 700, balance: 700, valuePaise: 70_000 });
    expect((await claimQr(f.token, b.id, device())).balance).toBe(700);
    await later(f.q.id);
    expect((await claimQr(f.token, a.id, device())).balance).toBe(1400);
    expect(await ledgerAgrees(a.id, f.m)).toBe(true);
    expect(await purchaseOverview(f.m)).toMatchObject({ customers: 2, scans: 3, issued: 2100, redeemed: 0 });
    expect((await exportRows(f.m, "purchases")).rows).toHaveLength(3);
  });

  it("pays a double tap only once", async () => {
    const f = await setup(); const c = await customer();
    const out = await outcomes(Array.from({ length: 6 }, () => claimQr(f.token, c.id, device())));
    expect(out.ok).toBe(1);
    expect(new Set(out.codes)).toEqual(new Set(["just_collected"]));
    expect((await walletOf(c.id, f.m)).balance).toBe(700);
  });

  it("refuses paused, replaced and deleted codes, and blocked shops", async () => {
    const c = await customer(); const claim = (t: string) => claimQr(t, c.id, device());
    const paused = await setup({ active: false });
    await expect(claim(paused.token)).rejects.toMatchObject({ code: "qr_invalid" });
    const f = await setup();
    await claim(f.token);
    const nonce = newNonce();
    await db.purchaseQr.update({ where: { id: f.q.id }, data: { nonce } });
    await expect(claim(f.token)).rejects.toMatchObject({ code: "qr_invalid" });
    await later(f.q.id);
    expect((await claim(signQr(nonce))).balance).toBe(1400);
    await db.merchant.update({ where: { id: f.m }, data: { status: "BLOCKED" } });
    await expect(claim(signQr(nonce))).rejects.toMatchObject({ code: "shop_unavailable" });
    await db.purchaseQr.delete({ where: { id: f.q.id } });
    expect((await walletOf(c.id, f.m)).balance).toBe(1400);
  });

  it("lets the points be redeemed as usual", async () => {
    const f = await setup(); const c = await customer();
    await claimQr(f.token, c.id, device());
    const r = await createRedemption(c.id, f.m, 700, "DISCOUNT");
    expect((await completeRedemption(f.m, f.staff.id, r.code))).toMatchObject({ valuePaise: 70_000, balance: 0 });
  });
});

describe("redeeming to UPI", () => {
  const ID = "asha@okaxis";

  it("takes the points at once, so parallel requests and counter codes cannot spend them twice", async () => {
    const f = await funded();
    const code = await createRedemption(f.c.id, f.m, 1000, "DISCOUNT");
    const out = await outcomes(Array.from({ length: 6 }, () => requestUpi(f.c.id, f.m, 1000, ID)));
    expect(out.ok).toBe(1);
    expect((await walletOf(f.c.id, f.m)).balance).toBe(500);
    expect(await ledgerAgrees(f.c.id, f.m)).toBe(true);
    await expect(completeRedemption(f.m, f.staff.id, code.code)).rejects.toMatchObject({ code: "code_invalid" });
  });

  it("is refused at the counter, and below the minimum", async () => {
    const f = await funded();
    await expect(requestUpi(f.c.id, f.m, 999, ID)).rejects.toMatchObject({ code: "below_minimum" });
    const r = await requestUpi(f.c.id, f.m, 1000, ID);
    await expect(completeRedemption(f.m, f.staff.id, r.code)).rejects.toMatchObject({ code: "code_invalid" });
  });

  it("accepts one answer only, and only from the same shop", async () => {
    const f = await funded(); const other = await shop();
    const r = await requestUpi(f.c.id, f.m, 1000, ID);
    await expect(settleUpi({ userId: other.staff.id, merchantId: other.merchant.id }, r.id, "REJECTED", "x")).rejects.toMatchObject({ code: "already_settled" });
    await settleUpi({ userId: f.staff.id, merchantId: f.m }, r.id, "PAID", "123456789012");
    await expect(settleUpi({ userId: f.staff.id, merchantId: f.m }, r.id, "REJECTED", "x")).rejects.toMatchObject({ code: "already_settled" });
    expect(await db.redemption.findUniqueOrThrow({ where: { id: r.id } })).toMatchObject({ status: "COMPLETED", note: "123456789012", valuePaise: 10_000 });
    expect((await walletOf(f.c.id, f.m)).balance).toBe(500);
  });

  it("returns the points once when refused, and does not count them as redeemed", async () => {
    const f = await funded();
    const r = await requestUpi(f.c.id, f.m, 1000, ID);
    expect((await overview(f.m)).redeemed).toBe(1000);
    const out = await outcomes(Array.from({ length: 5 }, () => settleUpi({ userId: f.staff.id, merchantId: f.m }, r.id, "REJECTED", "Wrong ID")));
    expect(out.ok).toBe(1);
    expect((await walletOf(f.c.id, f.m)).balance).toBe(1500);
    expect(await ledgerAgrees(f.c.id, f.m)).toBe(true);
    expect(await overview(f.m)).toMatchObject({ redeemed: 0, issued: 1500 });
    expect((await series(f.m, "day")).at(-1)).toMatchObject({ redeemed: 0, issued: 1500 });
  });

  it("knows a UPI ID from an email or phone number, and builds a payment link", () => {
    for (const ok of ["asha@okaxis", "98765.43210@ybl", "a-b_c@upi"]) expect(UPI_ID.test(ok)).toBe(true);
    for (const bad of ["asha@gmail.com", "9876543210", "@ybl", "a b@ybl", "asha@"]) expect(UPI_ID.test(bad)).toBe(false);
    expect(upiLink({ upiId: ID, name: "A & B", valuePaise: 10_050, note: "Shop X1" })).toBe("upi://pay?pa=asha@okaxis&pn=A%20%26%20B&am=100.50&cu=INR&tn=Shop%20X1");
  });
});

describe("reward balance", () => {
  const ID = "asha@okaxis";
  const topUp = async (merchantId: string, rupees: number) => {
    const order = `order_${randomUUID()}`;
    await db.payment.create({ data: { merchantId, amountPaise: rupees * 100, razorpayOrderId: order } });
    await Promise.all([markPaid(order, order + "p"), markPaid(order, order + "p")]);
  };
  const balance = async (id: string) => {
    const m = await db.merchant.findUniqueOrThrow({ where: { id }, include: { balance: true } });
    expect(m.balance.reduce((s, e) => s + e.amountPaise, 0)).toBe(m.balancePaise);
    return m.balancePaise;
  };

  it("adds a payment once and leaves the plan alone", async () => {
    const s = await shop();
    await topUp(s.merchant.id, 500);
    expect(await balance(s.merchant.id)).toBe(50_000);
    expect(await db.subscription.count({ where: { merchantId: s.merchant.id } })).toBe(0);
  });

  it("never goes below zero when many customers ask at once", async () => {
    const s = await shop(); await topUp(s.merchant.id, 250);
    const people = await Promise.all(Array.from({ length: 5 }, async () => {
      const c = await customer();
      for (let i = 0; i < 2; i++) await claimQr((await s.sticker()).token, c.id, device());
      return c;
    }));
    expect((await outcomes(people.map((c) => requestUpi(c.id, s.merchant.id, 1000, ID)))).ok).toBe(5);
    expect(await balance(s.merchant.id)).toBe(5_000);
    expect(await db.redemption.count({ where: { merchantId: s.merchant.id, fromBalance: true } })).toBe(2);
    expect(await db.redemption.count({ where: { merchantId: s.merchant.id, fromBalance: false } })).toBe(3);
  });

  it("leaves the balance alone and sends every request to the shop when online payments are off", async () => {
    const f = await funded(); await topUp(f.m, 100);
    const spy = vi.spyOn(envModule, "paymentsOn").mockReturnValue(false);
    try {
      const r = await requestUpi(f.c.id, f.m, 1000, ID);
      expect(await balance(f.m)).toBe(10_000);
      expect(await db.redemption.findUniqueOrThrow({ where: { id: r.id } })).toMatchObject({ status: "REQUESTED", fromBalance: false });
      await expect(createOrder(10_000, "x", {})).rejects.toMatchObject({ code: "payments_off" });
      await settleUpi({ userId: f.staff.id, merchantId: f.m }, r.id, "PAID", "123");
      expect(await balance(f.m)).toBe(10_000);
      expect((await walletOf(f.c.id, f.m)).balance).toBe(500);
    } finally { spy.mockRestore(); }
  });

  it("lets only the admin answer funded requests, and refusing returns points and money once", async () => {
    const f = await funded(); await topUp(f.m, 100);
    const r = await requestUpi(f.c.id, f.m, 1000, ID);
    expect(await balance(f.m)).toBe(0);
    await expect(settleUpi({ userId: f.staff.id, merchantId: f.m }, r.id, "PAID", null)).rejects.toMatchObject({ code: "already_settled" });
    expect((await outcomes(Array.from({ length: 4 }, () => settleUpi({ userId: f.staff.id }, r.id, "REJECTED", "Wrong ID")))).ok).toBe(1);
    expect(await balance(f.m)).toBe(10_000);
    expect((await walletOf(f.c.id, f.m)).balance).toBe(1500);
    expect(await ledgerAgrees(f.c.id, f.m)).toBe(true);
  });

  it("lets the shop answer its own funded requests in demo mode, but not another shop's or one being sent", async () => {
    const f = await funded(); const other = await shop(); await topUp(f.m, 100);
    const r = await requestUpi(f.c.id, f.m, 1000, ID);
    const answer = (s: typeof other | typeof f, m: string, result: "PAID" | "REJECTED") => settleUpi({ userId: s.staff.id, merchantId: m, demo: true }, r.id, result, "Demo");
    await expect(answer(other, other.merchant.id, "PAID")).rejects.toMatchObject({ code: "already_settled" });
    await db.redemption.update({ where: { id: r.id }, data: { payoutStatus: "sending" } });
    await expect(answer(f, f.m, "REJECTED")).rejects.toMatchObject({ code: "already_settled" });
    await db.redemption.update({ where: { id: r.id }, data: { payoutStatus: null } });
    await answer(f, f.m, "REJECTED");
    expect(await balance(f.m)).toBe(10_000);
    expect((await walletOf(f.c.id, f.m)).balance).toBe(1500);
    const again = await requestUpi(f.c.id, f.m, 1000, ID);
    await settleUpi({ userId: f.staff.id, merchantId: f.m, demo: true }, again.id, "PAID", "Demo");
    expect(await balance(f.m)).toBe(0);
    expect((await walletOf(f.c.id, f.m)).balance).toBe(500);
  });

  it("pays an older request from the balance once, and not for another shop", async () => {
    const f = await funded(); const other = await shop();
    const r = await requestUpi(f.c.id, f.m, 1000, ID);
    const fund = (m: string) => db.$transaction((tx) => fundRequest(tx, m, r.id));
    await expect(fund(f.m)).rejects.toMatchObject({ code: "balance_low" });
    await topUp(f.m, 300); await topUp(other.merchant.id, 300);
    await expect(fund(other.merchant.id)).rejects.toMatchObject({ code: "already_settled" });
    expect((await outcomes([fund(f.m), fund(f.m), fund(f.m)])).ok).toBe(1);
    expect(await balance(f.m)).toBe(20_000);
    await settleUpi({ userId: f.staff.id }, r.id, "PAID", null);
    expect(await balance(f.m)).toBe(20_000);
  });
});

describe("KYC", () => {
  const good = { legalName: "Shop", businessType: "Proprietorship", address: "Kochi", pan: "abcde 1234f", gstin: "", accountName: "Shop", account: "0012 3456 7890", account2: "001234567890", ifsc: "sbin0001234" };
  it("tidies good details and refuses bad ones", () => {
    expect(kycInput.parse(good)).toMatchObject({ pan: "ABCDE1234F", account: "001234567890", ifsc: "SBIN0001234", gstin: null });
    for (const bad of [{ pan: "ABC" }, { account2: "001234567891" }, { ifsc: "SBIN1001234" }, { gstin: "12" }]) expect(kycInput.safeParse({ ...good, ...bad }).success).toBe(false);
    expect(kycInput.safeParse({ ...good, gstin: "32ABCDE1234F1Z5" }).success).toBe(true);
  });
  it("encrypts so that values can be read back only unaltered", () => {
    const s = seal("001234567890");
    expect(s).not.toContain("1234"); expect(seal("001234567890")).not.toBe(s);
    expect(unseal(s)).toBe("001234567890");
    expect(unseal((s[0] === "A" ? "B" : "A") + s.slice(1))).toBeNull();
    expect(unseal("")).toBeNull();
  });
});

describe("birthdays and alerts", () => {
  it("pays the birthday offer once a year, with 29 February paid on the 28th", async () => {
    const s = await shop(); const c = await customer({ birthMonth: 2, birthDay: 29 });
    await db.wallet.create({ data: { customerId: c.id, merchantId: s.merchant.id } });
    await db.campaign.create({ data: { merchantId: s.merchant.id, type: "BIRTHDAY", name: "HB", bonusPoints: 50, startsAt: new Date("2020-01-01"), endsAt: new Date("2040-01-01") } });
    const day = new Date("2027-02-28T10:00:00+05:30");
    await Promise.all([awardBirthdays(day), awardBirthdays(day)]);
    await awardBirthdays(day);
    expect((await walletOf(c.id, s.merchant.id)).balance).toBe(50);
    await awardBirthdays(new Date("2028-02-28T10:00:00+05:30"));
    expect((await walletOf(c.id, s.merchant.id)).balance).toBe(50);
    await awardBirthdays(new Date("2028-02-29T10:00:00+05:30"));
    expect((await walletOf(c.id, s.merchant.id)).balance).toBe(100);
  });

  it("raises one alert when a used sticker keeps being scanned", async () => {
    const s = await shop(); const qr = await s.sticker();
    for (let i = 0; i < 7; i++) await recordScan({ id: qr.id, serial: 1, merchantId: s.merchant.id }, "ALREADY_USED", device());
    const alerts = await db.fraudAlert.findMany({ where: { merchantId: s.merchant.id } });
    expect(alerts).toHaveLength(1);
    expect(alerts[0].message).toContain("7 times");
  });
});
