import { describe, expect, it } from "vitest";
import { signQr, newNonce, verifyQr } from "@/lib/crypto";
import { db } from "@/lib/db";
import { recordScan } from "@/lib/fraud";
import { awardBirthdays, campaignBonuses, claimQr, completeRedemption, createRedemption, expireWallet } from "@/lib/points";
import { addDays } from "@/lib/time";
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
  const funded = async (stickers = 3, over = {}) => {
    const s = await shop(over); const c = await customer();
    for (let i = 0; i < stickers; i++) await claimQr((await s.sticker()).token, c.id, device());
    return { ...s, c, m: s.merchant.id };
  };

  it("enforces the minimum and the balance", async () => {
    const f = await funded();
    await expect(createRedemption(f.c.id, f.m, 999, "DISCOUNT")).rejects.toMatchObject({ code: "below_minimum" });
    await expect(createRedemption(f.c.id, f.m, 1501, "DISCOUNT")).rejects.toMatchObject({ code: "not_enough_points" });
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
