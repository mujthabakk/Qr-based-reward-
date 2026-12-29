import Link from "next/link";
import { Badge, Empty, PageHead, Pager, Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtDateTime, fmtRupees } from "@/lib/format";
import { pageAdmin } from "@/lib/session";

const SIZE = 50;

export default async function Payments({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  await pageAdmin();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [rows, total] = await Promise.all([db.payment.findMany({ include: { merchant: true }, orderBy: { createdAt: "desc" }, take: SIZE, skip: (page - 1) * SIZE }), db.payment.count()]);
  return (
    <>
      <PageHead title="Payments" />
      <Section title="All payments" note="Not finished means the payment window was opened but nothing was paid.">
        {rows.length ? <Table head={["Date", "Merchant", "For", { label: "Amount", right: true }, "Status", "Razorpay ID"]}>{rows.map((p) => <tr key={p.id}><td className="whitespace-nowrap">{fmtDateTime(p.paidAt ?? p.createdAt)}</td><td><Link className="link" href={`/admin/merchants/${p.merchantId}`}>{p.merchant.name}</Link></td><td>{p.planTier ?? "Reward balance"}</td><td className="text-right tabular-nums">{fmtRupees(p.amountPaise)}</td><td>{p.status === "PAID" ? <Badge tone="ok">Paid</Badge> : p.status === "FAILED" ? <Badge tone="bad">Failed</Badge> : <Badge>Not finished</Badge>}</td><td className="text-sm">{p.razorpayPaymentId ?? p.razorpayOrderId}</td></tr>)}</Table> : <Empty>No payments yet.</Empty>}
        <Pager page={page} total={total} size={SIZE} href={(n) => `/admin/payments?page=${n}`} />
      </Section>
    </>
  );
}
