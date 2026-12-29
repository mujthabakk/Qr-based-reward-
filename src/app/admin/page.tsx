import Link from "next/link";
import { Badge, Empty, PageHead, Pager, Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtDate, fmtNum, fmtRupees } from "@/lib/format";
import { pageAdmin } from "@/lib/session";

const SIZE = 50;

export default async function Merchants({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  await pageAdmin();
  const { q = "", page: p } = await searchParams;
  const page = Math.max(1, Number(p) || 1);
  const like = { contains: q, mode: "insensitive" as const };
  const where = q ? { OR: [{ name: like }, { city: like }, { phone: like }, { users: { some: { email: like } } }] } : {};
  const [merchants, total, customers, scans, revenue, blocked] = await Promise.all([
    db.merchant.findMany({ where, include: { _count: { select: { products: true, qrCodes: true, wallets: true } } }, orderBy: { createdAt: "desc" }, take: SIZE, skip: (page - 1) * SIZE }),
    db.merchant.count({ where }), db.customer.count(), db.qrCode.count({ where: { status: "USED" } }),
    db.payment.aggregate({ where: { status: "PAID", planTier: { not: null } }, _sum: { amountPaise: true } }), db.merchant.count({ where: { status: "BLOCKED" } }),
  ]);
  return (
    <>
      <PageHead title="Merchants" />
      <dl className="card mb-6 grid grid-cols-2 gap-px overflow-hidden bg-line lg:grid-cols-4">
        {[["Customers", fmtNum(customers)], ["Stickers scanned", fmtNum(scans)], ["Plan payments received", fmtRupees(revenue._sum.amountPaise ?? 0)], ["Blocked merchants", fmtNum(blocked)]].map(([l, v]) => <div key={l} className="bg-white p-4"><dt className="text-sm text-muted">{l}</dt><dd className="mt-1 text-3xl font-bold leading-tight">{v}</dd></div>)}
      </dl>
      <Section title={`${fmtNum(total)} ${q ? "found" : "merchants"}`}>
        <form className="mb-4 flex gap-2"><input className="input" type="search" name="q" defaultValue={q} aria-label="Search merchants" placeholder="Name, city, phone or email" /><button className="btn btn-plain">Search</button></form>
        {merchants.length ? (
          <Table head={["Shop", "City", "Plan", "Plan ends", { label: "Products", right: true }, { label: "QR codes", right: true }, { label: "Customers", right: true }, "Status"]}>
            {merchants.map((m) => (
              <tr key={m.id}><td><Link className="link" href={`/admin/merchants/${m.id}`}>{m.name}</Link></td><td>{m.city}</td><td>{m.planTier}</td><td className="whitespace-nowrap">{fmtDate(m.planEndsAt)}</td><td className="text-right tabular-nums">{fmtNum(m._count.products)}</td><td className="text-right tabular-nums">{fmtNum(m._count.qrCodes)}</td><td className="text-right tabular-nums">{fmtNum(m._count.wallets)}</td><td>{m.status === "BLOCKED" ? <Badge tone="bad">Blocked</Badge> : m.planEndsAt < new Date() ? <Badge>Plan ended</Badge> : <Badge tone="ok">Active</Badge>}</td></tr>
            ))}
          </Table>
        ) : <Empty>No merchants found.</Empty>}
        <Pager page={page} total={total} size={SIZE} href={(n) => `/admin?${new URLSearchParams({ q, page: String(n) })}`} />
      </Section>
    </>
  );
}
