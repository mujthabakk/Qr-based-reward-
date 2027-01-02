import { describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { bucketOf, moneyReport, reportFilter, reportRange, splitPaise } from "@/lib/money-report";
import { nearestPlace } from "@/lib/places";
import { claimQr, completeRedemption, createRedemption, requestUpi, savePlace, settleUpi } from "@/lib/points";
import { reportCsv, reportPdf, reportXlsx } from "@/lib/report-files";
import { customerPlaces, exportRows, scanPlaces } from "@/lib/reports";
import { newNonce, signQr } from "@/lib/crypto";
import { customer, device, shop } from "./helpers";

const all = (q = {}) => reportFilter({ period: "all", ...q });

/** Product A gives 500 points and is scanned first; product B gives 1,000. 1,000 points are worth ₹100. */
async function twoProducts() {
  const s = await shop();
  const b = await db.product.create({ data: { merchantId: s.merchant.id, name: "കോഴിക്കോടൻ ഹൽവ", points: 1000 } });
  const batch = await db.qrBatch.create({ data: { merchantId: s.merchant.id, productId: b.id, quantity: 1 } });
  const nonce = newNonce();
  await db.qrCode.create({ data: { nonce, serial: 1, merchantId: s.merchant.id, productId: b.id, batchId: batch.id } });
  const c = await customer({ name: "=Asha" });
  await claimQr((await s.sticker()).token, c.id, device());
  await claimQr(signQr(nonce), c.id, device());
  return { ...s, b, c };
}

describe("report filters", () => {
  const now = new Date("2026-12-31T19:00:00Z"); // 1 January 2027 in India, a Friday
  it.each([
    ["today", { from: "2027-01-01", to: "2027-01-01" }], ["week", { from: "2026-12-28", to: "2027-01-01" }], ["month", { from: "2027-01-01", to: "2027-01-01" }],
    ["last_month", { from: "2026-12-01", to: "2026-12-31" }], ["all", {}],
  ])("%s", (period, want) => expect(reportRange(reportFilter({ period }), now)).toEqual(want));
  it("puts custom dates the right way round and ignores bad ones", () => {
    expect(reportRange(reportFilter({ period: "custom", from: "2026-05-09", to: "2026-05-01" }))).toEqual({ from: "2026-05-01", to: "2026-05-09" });
    expect(reportRange(reportFilter({ period: "custom", from: "2026-02-31", to: "x" }))).toEqual({});
    expect(reportFilter({ period: "nope", group: ["a"] })).toMatchObject({ period: "month", group: "day", item: "" });
  });
  it("starts weeks on Monday", () => expect(["2026-12-27", "2026-12-28"].map((d) => bucketOf(d, "week"))).toEqual(["2026-12-21", "2026-12-28"]));
});

describe("financial report", () => {
  it("splits money without losing a paisa", () => {
    const parts = splitPaise(1000, [{ item: "a", points: 1 }, { item: "b", points: 1 }, { item: "c", points: 1 }]);
    expect(parts.map((p) => p.paise)).toEqual([333, 334, 333]);
  });

  it("counts coupons and money, and splits them by product in the order points are spent", async () => {
    const { merchant, staff, product, b, c } = await twoProducts();
    await completeRedemption(merchant.id, staff.id, (await createRedemption(c.id, merchant.id, 1200, "DISCOUNT")).code);
    const r = await moneyReport(merchant, all());
    expect(r.total).toEqual({ coupons: 2, given: 1500, redeemed: 1200, paise: 12_000 });
    expect(r).toMatchObject({ customers: 1, givenPaise: 15_000, kinds: { DISCOUNT: 12_000, CASHBACK: 0, UPI: 0 } });
    expect((await moneyReport(merchant, all({ item: product.id }))).total).toEqual({ coupons: 1, given: 500, redeemed: 500, paise: 5000 });
    expect((await moneyReport(merchant, all({ item: b.id }))).total).toEqual({ coupons: 1, given: 1000, redeemed: 700, paise: 7000 });
    expect((await moneyReport(merchant, all({ period: "today" }))).total).toEqual(r.total);
    expect((await moneyReport(merchant, all({ period: "custom", to: "2020-01-01" }))).total).toEqual({ coupons: 0, given: 0, redeemed: 0, paise: 0 });
  });

  it("counts a UPI request only once it is paid, and gives refused points back to their product", async () => {
    const { merchant, staff, product, c } = await twoProducts();
    const by = { userId: staff.id, merchantId: merchant.id, demo: true };
    const first = await requestUpi(c.id, merchant.id, 1000, "a@upi");
    expect(await moneyReport(merchant, all())).toMatchObject({ total: { redeemed: 0, paise: 0 }, waiting: { count: 1, paise: 10_000 } });
    await settleUpi(by, first.id, "REJECTED", "no");
    expect(await moneyReport(merchant, all())).toMatchObject({ total: { given: 1500, redeemed: 0, paise: 0 }, waiting: { count: 0 } });
    await settleUpi(by, (await requestUpi(c.id, merchant.id, 1500, "a@upi")).id, "PAID", "REF1");
    expect((await moneyReport(merchant, all())).kinds.UPI).toBe(15_000);
    expect((await moneyReport(merchant, all({ item: product.id }))).total.paise).toBe(5000);
  });

  it("refuses another shop's product", async () => {
    const [a, b] = [await shop(), await shop()];
    await expect(moneyReport(a.merchant, all({ item: b.product.id }))).rejects.toMatchObject({ status: 404 });
  });

  it("makes CSV, Excel and PDF files, also when empty", async () => {
    const { merchant, staff, c } = await twoProducts();
    const empty = await moneyReport(merchant, all({ period: "custom", to: "2020-01-01" }));
    await completeRedemption(merchant.id, staff.id, (await createRedemption(c.id, merchant.id, 1000, "CASHBACK")).code);
    const r = await moneyReport(merchant, all());
    const csv = reportCsv(r, false);
    expect(csv).toContain("Total rupees spent,100\r\n");
    expect(csv).toContain(",'=Asha,");
    for (const x of [r, empty]) {
      expect(Buffer.from(await reportXlsx(x, false)).subarray(0, 2).toString()).toBe("PK");
      expect((await reportPdf(x, true)).subarray(0, 5).toString()).toBe("%PDF-");
    }
  });
});

describe("places", () => {
  it.each([
    [11.146, 75.964, "Kondotty, Malappuram"], [11.2588, 75.7804, "Kozhikode"], [10.015, 76.34, "Kakkanad, Ernakulam"], [25.2, 55.27, "Outside India"],
  ])("%s, %s is %s", (lat, lng, want) => expect(nearestPlace(lat, lng)).toBe(want));

  it("keeps a place only for the customer's own claim, once", async () => {
    const s = await shop();
    const [a, b] = [await customer(), await customer()];
    const { claim } = await claimQr((await s.sticker()).token, a.id, device());
    await savePlace(b.id, claim, "Kochi, Ernakulam");
    expect(await scanPlaces(s.merchant.id)).toEqual({ places: [], unknown: 1 });
    await savePlace(a.id, claim, "Tirur, Malappuram");
    await savePlace(a.id, claim, "Kochi, Ernakulam");
    expect(await scanPlaces(s.merchant.id)).toEqual({ places: [{ place: "Tirur, Malappuram", scans: 1, customers: 1, points: 500 }], unknown: 0 });
  });

  it("counts scans and money by place, and can narrow to one", async () => {
    const s = await shop();
    const c = await customer();
    for (const place of ["Kozhikode", "Tirur, Malappuram", "Tirur, Malappuram", null]) {
      const { claim } = await claimQr((await s.sticker()).token, c.id, device());
      if (place) await savePlace(c.id, claim, place);
    }
    await completeRedemption(s.merchant.id, s.staff.id, (await createRedemption(c.id, s.merchant.id, 1200, "DISCOUNT")).code);
    const r = await moneyReport(s.merchant, all());
    expect(r.byPlace.map((p) => [p.label, p.coupons, p.paise])).toEqual([["Tirur, Malappuram", 2, 7000], ["Kozhikode", 1, 5000], ["Location not shared", 1, 0]]);
    expect((await moneyReport(s.merchant, all({ place: "Tirur, Malappuram" }))).total).toEqual({ coupons: 2, given: 1000, redeemed: 700, paise: 7000 });
    expect((await moneyReport(s.merchant, all({ place: "-" }))).total).toEqual({ coupons: 1, given: 500, redeemed: 0, paise: 0 });
    expect([...(await customerPlaces(s.merchant.id)).values()]).toEqual([["Tirur, Malappuram", "Kozhikode"]]);
    const rows = async (kind: "scans" | "customers" | "redemptions", place?: string) => (await exportRows(s.merchant.id, kind, undefined, undefined, place)).rows.length;
    expect([await rows("scans"), await rows("scans", "Tirur, Malappuram"), await rows("scans", "Nowhere")]).toEqual([4, 2, 0]);
    expect([await rows("customers", "Kozhikode"), await rows("customers", "Nowhere"), await rows("redemptions", "Kozhikode"), await rows("redemptions", "Nowhere")]).toEqual([1, 0, 1, 0]);
    await expect(moneyReport(s.merchant, all({ place: "Nowhere" }))).rejects.toMatchObject({ status: 404 });
    expect(reportCsv(r, false)).toContain('"Tirur, Malappuram",2,1000,700,70\r\n');
  });
});
