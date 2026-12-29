import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton, ApiForm } from "@/components/forms";
import { Badge, Field, PageHead, Section, Table } from "@/components/ui";
import { unseal } from "@/lib/crypto";
import { db } from "@/lib/db";
import { paymentsOn } from "@/lib/env";
import { fmtDate, fmtNum, fmtRupees } from "@/lib/format";
import { usage } from "@/lib/plans";
import { overview } from "@/lib/reports";
import { pageAdmin } from "@/lib/session";

export default async function MerchantPage({ params }: { params: Promise<{ id: string }> }) {
  await pageAdmin();
  const { id } = await params;
  const m = await db.merchant.findUnique({ where: { id }, include: { users: true, kyc: true, subscriptions: { orderBy: { createdAt: "desc" }, include: { payment: true } } } });
  if (!m) notFound();
  const [u, o, alerts, plans] = await Promise.all([usage(id), overview(id), db.fraudAlert.count({ where: { merchantId: id, resolvedAt: null } }), db.plan.findMany({ orderBy: { pricePaise: "asc" } })]);
  const owner = m.users.find((x) => x.role === "OWNER");
  const blocked = m.status === "BLOCKED";
  const facts = [["Owner", owner?.name], ["Email", owner?.email], ["Phone", m.phone], ["City", m.city], ["Joined", fmtDate(m.createdAt)], ["Products", fmtNum(u.products)], ["QR codes this month", fmtNum(u.qrThisMonth)], ["Stickers scanned", `${fmtNum(o.scanned)} of ${fmtNum(o.generated)}`], ["Customers", fmtNum(u.customers)], ["Points given", fmtNum(o.issued)], ["Points redeemed", fmtNum(o.redeemed)], ...(paymentsOn() ? [["Reward balance", fmtRupees(m.balancePaise)]] : []), ["Open alerts", fmtNum(alerts)]];
  return (
    <>
      <Link className="link" href="/admin">All merchants</Link>
      <div className="mt-3" /><PageHead title={m.name}>{blocked ? <Badge tone="bad">Blocked</Badge> : <Badge tone="ok">Active</Badge>}</PageHead>
      <Section title="Details"><dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">{facts.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-sm text-muted">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}</dl></Section>
      <Section title={blocked ? "Unblock this merchant" : "Block this merchant"} note={blocked ? m.blockedReason : "They can log in but not use the dashboard. Customers cannot scan or redeem, and unused stickers stay unused."}>
        {blocked ? <ActionButton action={`/api/admin/merchants/${id}`} method="PATCH" body={{ action: "unblock" }} className="btn btn-primary">Unblock</ActionButton> : (
          <ApiForm action={`/api/admin/merchants/${id}`} method="PATCH" extra={{ action: "block" }} submit="Block merchant"><Field label="Reason" help="The merchant sees this"><input className="input" name="reason" maxLength={200} required /></Field></ApiForm>
        )}
      </Section>
      {paymentsOn() && <Section title="KYC and bank" note={m.kyc ? `Sent on ${fmtDate(m.kyc.submittedAt)}. Check the PAN and bank account yourself; Scan It does not check them with the bank or tax office.` : undefined}>
        {!m.kyc ? <p>The shop has not sent its details yet.</p> : (
          <>
            <p className="mb-4">{m.kyc.status === "VERIFIED" ? <Badge tone="ok">Approved</Badge> : m.kyc.status === "REJECTED" ? <Badge tone="bad">Sent back</Badge> : <Badge tone="info">Waiting for you</Badge>} {m.kyc.reason}</p>
            <dl className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {[["Legal name", m.kyc.legalName], ["Type", m.kyc.businessType], ["PAN", unseal(m.kyc.panSealed) ?? "Cannot be read"], ["GSTIN", m.kyc.gstin ?? "None"], ["Account holder", m.kyc.accountName], ["Account number", unseal(m.kyc.accountSealed) ?? "Cannot be read"], ["IFSC", m.kyc.ifsc], ["Address", m.kyc.address]].map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-sm text-muted">{k}</dt><dd className="break-words font-semibold">{v}</dd></div>)}
            </dl>
            {m.kyc.status === "SUBMITTED" && (
              <div className="grid gap-5">
                <ActionButton action={`/api/admin/merchants/${id}`} method="PATCH" body={{ action: "kyc_verify" }} className="btn btn-primary justify-self-start">Approve details</ActionButton>
                <ApiForm action={`/api/admin/merchants/${id}`} method="PATCH" extra={{ action: "kyc_reject" }} submit="Send back"><Field label="What needs fixing" help="The merchant sees this"><input className="input" name="reason" maxLength={200} required /></Field></ApiForm>
              </div>
            )}
          </>
        )}
      </Section>}
      {paymentsOn() && m.balancePaise > 0 && (
        <Section title="Return balance to the shop" note={`${fmtRupees(m.balancePaise)} is unused. Send the money to the bank account above first, then record it here.`}>
          <ApiForm action={`/api/admin/merchants/${id}`} method="PATCH" extra={{ action: "return_balance" }} submit="Record money sent" reset className="grid gap-4 sm:grid-cols-2">
            <Field label="Amount (₹)"><input className="input" name="rupees" inputMode="numeric" required /></Field>
            <Field label="Bank reference"><input className="input" name="reference" maxLength={60} required /></Field>
          </ApiForm>
        </Section>
      )}
      <Section title="Business type" note="Product brands put a QR sticker on every pack. Shops and services show one QR for each purchase amount. Changing this only changes their menu; nothing is deleted.">
        <ApiForm action={`/api/admin/merchants/${id}`} method="PATCH" extra={{ action: "kind" }} submit="Save type"><Field label="Type"><select className="input" name="kind" defaultValue={m.kind}><option value="PRODUCT">Product brand</option><option value="SERVICE">Shop or service</option></select></Field></ApiForm>
      </Section>
      <Section title="Plan" note={`${m.planTier}, until ${fmtDate(m.planEndsAt)}. Giving a plan here takes no payment, so use it for bank transfers or free extensions.`}>
        <ApiForm action={`/api/admin/merchants/${id}`} method="PATCH" extra={{ action: "grant" }} submit="Give plan" done="Plan updated"><Field label="Plan"><select className="input" name="tier" defaultValue={m.planTier}>{plans.map((p) => <option key={p.tier} value={p.tier}>{p.name}, {p.durationDays} days</option>)}</select></Field></ApiForm>
        <div className="mt-6"><Table head={["Plan", "From", "Until", "Paid"]}>{m.subscriptions.map((s) => <tr key={s.id}><td>{s.planTier}</td><td>{fmtDate(s.startsAt)}</td><td>{fmtDate(s.endsAt)}</td><td>{s.payment ? fmtRupees(s.payment.amountPaise) : "Given free"}</td></tr>)}</Table></div>
      </Section>
    </>
  );
}
