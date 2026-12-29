import Link from "next/link";
import { ActionButton } from "@/components/forms";
import { PayoutCard } from "@/components/payout-card";
import { Badge, Empty, Notice, PageHead, Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { isDemoOtp, paymentsOn } from "@/lib/env";
import { fmtDateTime, fmtNum, fmtRupees } from "@/lib/format";
import { pageOwner } from "@/lib/session";

const SHOWN = 20;

export default async function Payouts() {
  const { merchantId, merchant } = await pageOwner();
  const prepaid = paymentsOn();
  const include = { merchant: true, wallet: { include: { customer: true } } } as const;
  const mine = { merchantId, status: "REQUESTED", fromBalance: false } as const;
  const [waiting, total, rest] = await Promise.all([
    db.redemption.findMany({ where: mine, include, orderBy: { createdAt: "asc" }, take: SHOWN }),
    db.redemption.count({ where: mine }),
    db.redemption.findMany({ where: { merchantId, kind: "UPI", OR: [{ status: { not: "REQUESTED" } }, { fromBalance: true }] }, include, orderBy: { createdAt: "desc" }, take: 30 }),
  ]);
  // Only requests set aside from a balance need these buttons; the rest have a card with a QR above.
  const demo = isDemoOtp() && rest.some((r) => r.status === "REQUESTED");
  return (
    <>
      <PageHead title="UPI requests" />
      {prepaid && <Notice>Your reward balance is <strong>{fmtRupees(merchant.balancePaise)}</strong>. While it covers a request, Scan It sends the money for you. <Link className="link" href="/dashboard/balance">Add money</Link></Notice>}
      <Section title={`Waiting for you (${fmtNum(total)})`} note={prepaid ? "Your balance did not cover these. Pay from your own UPI app and press the paid button, or add money and pay from your balance. The customer's points are already taken." : "Scan the QR with your UPI app and pay. The customer's UPI ID and the amount are filled in. Then press the paid button. The customer's points are already taken."}>
        {!waiting.length && <Empty>No one is waiting for you to pay.</Empty>}
        <ul className="grid gap-4">
          {waiting.map((r) => (
            <PayoutCard key={r.id} r={r} action={`/api/payouts/${r.id}`}>
              {prepaid && merchant.balancePaise >= r.valuePaise && <ActionButton action={`/api/payouts/${r.id}/fund`} className="btn btn-plain" confirm={`Use ${fmtRupees(r.valuePaise)} of your balance?`}>Pay from my balance</ActionButton>}
            </PayoutCard>
          ))}
        </ul>
        {total > waiting.length && <p className="mt-4 text-sm text-muted">Showing the oldest {waiting.length}. The rest appear as you finish these.</p>}
      </Section>
      {rest.length > 0 && (
        <Section title="Other requests" note={demo ? "Demo mode: you can approve or reject here. Approving only marks the request as paid. No money is sent." : undefined}>
          <Table head={["Asked on", "Customer", "UPI ID", { label: "Points", right: true }, { label: "Value", right: true }, ...(prepaid ? ["Paid from"] : []), "Status", "Reference or reason", ...(demo ? [""] : [])]}>
            {rest.map((r) => (
              <tr key={r.id}><td className="whitespace-nowrap">{fmtDateTime(r.createdAt)}</td><td>{r.wallet.customer.name ?? r.wallet.customer.phone}</td><td>{r.upiId}</td><td className="text-right tabular-nums">{fmtNum(r.points)}</td><td className="text-right tabular-nums">{fmtRupees(r.valuePaise)}</td>{prepaid && <td>{r.fromBalance ? "Balance" : "Your UPI"}</td>}<td>{r.status === "COMPLETED" ? <Badge tone="ok">Paid</Badge> : r.status === "REJECTED" ? <Badge tone="bad">Refused</Badge> : <Badge tone="info">Scan It is sending</Badge>}</td><td>{r.note}</td>
                {demo && <td>{r.status === "REQUESTED" && !r.payoutStatus && (
                  <span className="flex flex-wrap gap-2">
                    <ActionButton action={`/api/payouts/${r.id}`} method="PATCH" body={{ action: "paid", reference: "Demo" }} className="btn btn-primary btn-sm" confirm="Mark as paid?">Approve</ActionButton>
                    <ActionButton action={`/api/payouts/${r.id}`} method="PATCH" body={{ action: "reject", reason: "Rejected by the shop" }} confirm="Return the points?">Reject</ActionButton>
                  </span>
                )}</td>}</tr>
            ))}
          </Table>
        </Section>
      )}
    </>
  );
}
