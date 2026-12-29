import { PayButton } from "@/components/checkout";
import { Badge, Notice, PageHead, Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtDate, fmtNum, fmtRupees } from "@/lib/format";
import { usage } from "@/lib/plans";
import { razorpayReady } from "@/lib/razorpay";
import { pageOwner } from "@/lib/session";

const cap = (n: number | null) => (n === null ? "Unlimited" : fmtNum(n));

export default async function Billing() {
  const { merchantId, merchant: m } = await pageOwner();
  const [plans, u, payments] = await Promise.all([
    db.plan.findMany({ orderBy: { pricePaise: "asc" } }), usage(merchantId),
    db.payment.findMany({ where: { merchantId, status: "PAID", planTier: { not: null } }, orderBy: { createdAt: "desc" } }),
  ]);
  const plan = plans.find((p) => p.tier === m.planTier);
  const active = m.planEndsAt > new Date();
  const ready = razorpayReady();
  const meters = [["Products", u.products, plan?.maxProducts], ["QR codes this month", u.qrThisMonth, plan?.maxQrPerMonth], ["Customers", u.customers, plan?.maxCustomers]] as const;
  return (
    <>
      <PageHead title="Billing" />
      {!ready && <Notice>Online payment is not switched on yet. Contact ScanKitti support to change your plan.</Notice>}
      <Section title={`${plan?.name} plan`} note={`${active ? "Active until" : "Ended on"} ${fmtDate(m.planEndsAt)}.`}>
        <dl className="grid gap-5 sm:grid-cols-3">
          {meters.map(([label, n, max]) => (
            <div key={label}><dt className="text-sm text-muted">{label}</dt><dd className="font-semibold">{fmtNum(n)} of {cap(max ?? null)}</dd>
              {max != null && <div className="mt-2 h-2 overflow-hidden rounded-full bg-sky"><div className={`h-full rounded-full ${n >= max ? "bg-bad" : "bg-blue"}`} style={{ width: `${Math.min(100, (n / max) * 100)}%` }} /></div>}</div>
          ))}
        </dl>
        <p className="mt-5 text-sm text-muted">Customers always get their points, even if you pass the customer limit. You will need a bigger plan before making more QR codes.</p>
      </Section>
      <Section title="Plans" note="Renewing your current plan adds a year to the time you have left. Moving to another plan starts today and replaces the current one.">
        <Table head={["Plan", { label: "Per year", right: true }, { label: "Products", right: true }, { label: "QR codes a month", right: true }, { label: "Customers", right: true }, ""]}>
          {plans.filter((p) => p.tier !== "TRIAL").map((p) => (
            <tr key={p.tier}><td className="whitespace-nowrap"><strong>{p.name}</strong> {p.tier === m.planTier && active && <Badge tone="ok">Current</Badge>}</td><td className="text-right tabular-nums">{fmtRupees(p.pricePaise)}</td><td className="text-right tabular-nums">{cap(p.maxProducts)}</td><td className="text-right tabular-nums">{cap(p.maxQrPerMonth)}</td><td className="text-right tabular-nums">{cap(p.maxCustomers)}</td><td className="text-right">{ready && <PayButton tier={p.tier} label={p.tier === m.planTier ? "Renew" : `Get ${p.name}`} />}</td></tr>
          ))}
        </Table>
      </Section>
      {payments.length > 0 && (
        <Section title="Payments">
          <Table head={["Date", "Plan", { label: "Amount", right: true }, "Payment ID"]}>{payments.map((p) => <tr key={p.id}><td>{fmtDate(p.paidAt!)}</td><td>{plans.find((x) => x.tier === p.planTier)?.name}</td><td className="text-right tabular-nums">{fmtRupees(p.amountPaise)}</td><td className="break-all">{p.razorpayPaymentId}</td></tr>)}</Table>
        </Section>
      )}
    </>
  );
}
