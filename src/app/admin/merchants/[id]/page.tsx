import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton, ApiForm } from "@/components/forms";
import { Badge, Field, PageHead, Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtDate, fmtNum, fmtRupees } from "@/lib/format";
import { usage } from "@/lib/plans";
import { overview } from "@/lib/reports";
import { pageAdmin } from "@/lib/session";

export default async function MerchantPage({ params }: { params: Promise<{ id: string }> }) {
  await pageAdmin();
  const { id } = await params;
  const m = await db.merchant.findUnique({ where: { id }, include: { users: true, subscriptions: { orderBy: { createdAt: "desc" }, include: { payment: true } } } });
  if (!m) notFound();
  const [u, o, alerts, plans] = await Promise.all([usage(id), overview(id), db.fraudAlert.count({ where: { merchantId: id, resolvedAt: null } }), db.plan.findMany({ orderBy: { pricePaise: "asc" } })]);
  const owner = m.users.find((x) => x.role === "OWNER");
  const blocked = m.status === "BLOCKED";
  const facts = [["Owner", owner?.name], ["Email", owner?.email], ["Phone", m.phone], ["City", m.city], ["Joined", fmtDate(m.createdAt)], ["Products", fmtNum(u.products)], ["QR codes this month", fmtNum(u.qrThisMonth)], ["Stickers scanned", `${fmtNum(o.scanned)} of ${fmtNum(o.generated)}`], ["Customers", fmtNum(u.customers)], ["Points given", fmtNum(o.issued)], ["Points redeemed", fmtNum(o.redeemed)], ["Open alerts", fmtNum(alerts)]];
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
      <Section title="Plan" note={`${m.planTier}, until ${fmtDate(m.planEndsAt)}. Giving a plan here takes no payment, so use it for bank transfers or free extensions.`}>
        <ApiForm action={`/api/admin/merchants/${id}`} method="PATCH" extra={{ action: "grant" }} submit="Give plan" done="Plan updated"><Field label="Plan"><select className="input" name="tier" defaultValue={m.planTier}>{plans.map((p) => <option key={p.tier} value={p.tier}>{p.name}, {p.durationDays} days</option>)}</select></Field></ApiForm>
        <div className="mt-6"><Table head={["Plan", "From", "Until", "Paid"]}>{m.subscriptions.map((s) => <tr key={s.id}><td>{s.planTier}</td><td>{fmtDate(s.startsAt)}</td><td>{fmtDate(s.endsAt)}</td><td>{s.payment ? fmtRupees(s.payment.amountPaise) : "Given free"}</td></tr>)}</Table></div>
      </Section>
    </>
  );
}
