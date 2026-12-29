import { PayoutCard } from "@/components/payout-card";
import { Badge, Empty, PageHead, Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtDateTime, fmtNum, fmtRupees } from "@/lib/format";
import { payoutsReady } from "@/lib/razorpayx";
import { pageAdmin } from "@/lib/session";

const SHOWN = 20;

export default async function AdminPayouts() {
  await pageAdmin();
  const auto = payoutsReady();
  const include = { merchant: true, wallet: { include: { customer: true } } } as const;
  const where = { status: "REQUESTED", fromBalance: true } as const;
  const [waiting, sum, done] = await Promise.all([
    db.redemption.findMany({ where, include, orderBy: { createdAt: "asc" }, take: SHOWN }),
    db.redemption.aggregate({ where, _sum: { valuePaise: true }, _count: true }),
    db.redemption.findMany({ where: { fromBalance: true, status: { not: "REQUESTED" } }, include, orderBy: { completedAt: "desc" }, take: 50 }),
  ]);
  return (
    <>
      <PageHead title="Payouts" />
      <Section title={`To send: ${fmtNum(sum._count)}, ${fmtRupees(sum._sum.valuePaise ?? 0)}`} note={`The shops have already paid you this money, and it is set aside from their balance. ${auto ? "Accept a request and RazorpayX sends the money." : "Send each one from your UPI app, then mark it."} Refusing returns the points to the customer and the money to the shop's balance.`}>
        {!waiting.length && <Empty>Nothing to send.</Empty>}
        <ul className="grid gap-4">{waiting.map((r) => <PayoutCard key={r.id} r={r} action={`/api/admin/payouts/${r.id}`} showShop auto={auto} />)}</ul>
        {sum._count > waiting.length && <p className="mt-4 text-sm text-muted">Showing the oldest {waiting.length}. The rest appear as you finish these.</p>}
      </Section>
      {done.length > 0 && (
        <Section title="Finished">
          <Table head={["When", "Shop", "UPI ID", { label: "Value", right: true }, "Status", "Reference or reason"]}>
            {done.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{fmtDateTime(r.completedAt!)}</td><td>{r.merchant.name}</td><td>{r.upiId}</td><td className="text-right tabular-nums">{fmtRupees(r.valuePaise)}</td><td>{r.status === "COMPLETED" ? <Badge tone="ok">Paid</Badge> : <Badge tone="bad">Refused</Badge>}</td><td>{r.note}</td></tr>)}
          </Table>
        </Section>
      )}
    </>
  );
}
