import Link from "next/link";
import { notFound } from "next/navigation";
import { AddMoney } from "@/components/checkout";
import { Empty, PageHead, Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { paymentsOn } from "@/lib/env";
import { fmtDateTime, fmtNum, fmtRupees, pointsToPaise } from "@/lib/format";
import { razorpayReady } from "@/lib/razorpay";
import { pageOwner } from "@/lib/session";

export default async function Balance() {
  const { merchantId, merchant: m } = await pageOwner();
  if (!paymentsOn()) notFound();
  const [kyc, entries, held] = await Promise.all([
    db.merchantKyc.findUnique({ where: { merchantId } }),
    db.balanceEntry.findMany({ where: { merchantId }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.wallet.aggregate({ where: { merchantId }, _sum: { balance: true } }),
  ]);
  const points = held._sum.balance ?? 0;
  return (
    <>
      <PageHead title="Reward balance" />
      <dl className="card mb-6 grid gap-px overflow-hidden bg-line sm:grid-cols-2">
        <div className="bg-white p-5"><dt className="text-sm text-muted">Your balance</dt><dd className="mt-1 text-4xl font-bold leading-tight">{fmtRupees(m.balancePaise)}</dd></div>
        <div className="bg-white p-5"><dt className="text-sm text-muted">Points your customers hold now</dt><dd className="mt-1 text-4xl font-bold leading-tight">{fmtRupees(pointsToPaise(points, m))}</dd><dd className="text-sm text-muted">{fmtNum(points)} points, if everyone redeemed today</dd></div>
      </dl>
      <Section title="Add money" note="When a customer asks for their points by UPI, the money comes from this balance and Scan It sends it. Discounts and cash you give at your counter do not use it.">
        {kyc?.status !== "VERIFIED" ? (
          <p>{kyc?.status === "SUBMITTED" ? "Scan It is checking your KYC. You can add money once it is approved." : <>Before you can add money, Scan It must approve your business and bank details. <Link className="link" href="/dashboard/kyc">Fill in KYC</Link></>}</p>
        ) : razorpayReady() ? <AddMoney /> : <p>Online payment is not switched on yet. Contact Scan It support.</p>}
      </Section>
      <Section title="History">
        {entries.length ? (
          <Table head={["When", "What", { label: "Amount", right: true }]}>
            {entries.map((e) => <tr key={e.id}><td className="whitespace-nowrap">{fmtDateTime(e.createdAt)}</td><td>{e.label}</td><td className={`whitespace-nowrap text-right font-semibold tabular-nums ${e.amountPaise > 0 ? "text-ok" : ""}`}>{e.amountPaise > 0 ? "+" : "−"}{fmtRupees(Math.abs(e.amountPaise))}</td></tr>)}
          </Table>
        ) : <Empty>No money added yet.</Empty>}
      </Section>
    </>
  );
}
