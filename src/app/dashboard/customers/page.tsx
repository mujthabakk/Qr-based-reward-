import { Empty, PageHead, Pager, Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtDate, fmtNum, fmtRupees, pointsToPaise } from "@/lib/format";
import { pageOwner } from "@/lib/session";

const SIZE = 50;

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const { merchantId, merchant } = await pageOwner();
  const { q = "", page: p } = await searchParams;
  const page = Math.max(1, Number(p) || 1);
  const digits = q.replace(/\D/g, "");
  const where = { merchantId, ...(q && { customer: { OR: [{ name: { contains: q, mode: "insensitive" as const } }, ...(digits ? [{ phone: { contains: digits } }] : [])] } }) };
  const [wallets, total] = await Promise.all([
    db.wallet.findMany({ where, include: { customer: true }, orderBy: { balance: "desc" }, take: SIZE, skip: (page - 1) * SIZE }),
    db.wallet.count({ where }),
  ]);
  return (
    <>
      <PageHead title="Customers"><span className="text-muted">{fmtNum(total)} {q ? "found" : "in total"}</span></PageHead>
      <Section title="All customers">
        <form className="mb-4 flex gap-2"><input className="input" type="search" name="q" defaultValue={q} aria-label="Search by name or phone" placeholder="Name or phone" /><button className="btn btn-plain">Search</button></form>
        {wallets.length ? (
          <Table head={["Phone", "Name", { label: "Points", right: true }, { label: "Worth", right: true }, "Joined"]}>
            {wallets.map((w) => (
              <tr key={w.id}><td className="whitespace-nowrap tabular-nums">{w.customer.phone}</td><td>{w.customer.name ?? <span className="text-muted">Not given</span>}</td><td className="text-right tabular-nums">{fmtNum(w.balance)}</td><td className="text-right tabular-nums">{fmtRupees(pointsToPaise(w.balance, merchant))}</td><td className="whitespace-nowrap">{fmtDate(w.createdAt)}</td></tr>
            ))}
          </Table>
        ) : <Empty>{q ? "Nobody matches that search." : "Customers appear here after their first scan."}</Empty>}
        <Pager page={page} total={total} size={SIZE} href={(n) => `/dashboard/customers?${new URLSearchParams({ q, page: String(n) })}`} />
      </Section>
    </>
  );
}
