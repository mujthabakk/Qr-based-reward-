import { PlaceSelect } from "@/components/scan-places";
import { Empty, PageHead, Pager, Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtDate, fmtNum, fmtRupees, pointsToPaise } from "@/lib/format";
import { reportPlaces } from "@/lib/money-report";
import { collectedIn, customerPlaces } from "@/lib/reports";
import { pageOwner } from "@/lib/session";

const SIZE = 50;
const PLACES = 2;

function Places({ all }: { all: string[] }) {
  if (!all.length) return <span className="text-muted">Not shared</span>;
  return <>{all.slice(0, PLACES).map((p) => <div key={p}>{p}</div>)}{all.length > PLACES && <div className="text-sm text-muted">and {all.length - PLACES} more</div>}</>;
}

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; place?: string; page?: string }> }) {
  const { merchantId, merchant } = await pageOwner();
  const { q = "", place = "", page: p } = await searchParams;
  const page = Math.max(1, Number(p) || 1);
  const digits = q.replace(/\D/g, "");
  const where = { merchantId, ...(place && collectedIn(place)), ...(q && { customer: { OR: [{ name: { contains: q, mode: "insensitive" as const } }, ...(digits ? [{ phone: { contains: digits } }] : [])] } }) };
  const [wallets, total, allPlaces] = await Promise.all([
    db.wallet.findMany({ where, include: { customer: true }, orderBy: { balance: "desc" }, take: SIZE, skip: (page - 1) * SIZE }),
    db.wallet.count({ where }),
    reportPlaces(merchantId),
  ]);
  const places = await customerPlaces(merchantId, wallets.map((w) => w.id));
  // The place being searched for comes first, so it is never hidden behind "more".
  const placesOf = (id: string) => (places.get(id) ?? []).toSorted((a, b) => Number(b === place) - Number(a === place));
  return (
    <>
      <PageHead title="Customers"><span className="text-muted">{fmtNum(total)} {q || place ? "found" : "in total"}</span></PageHead>
      <Section title="All customers">
        <form className="mb-4 grid gap-2 sm:grid-cols-[1fr_16rem_auto]"><input className="input" type="search" name="q" defaultValue={q} aria-label="Search by name or phone" placeholder="Name or phone" /><PlaceSelect places={allPlaces} value={place} label="Place" /><button className="btn btn-plain">Search</button></form>
        {wallets.length ? (
          <Table head={["Phone", "Name", "Location", { label: "Points", right: true }, { label: "Worth", right: true }, "Joined"]}>
            {wallets.map((w) => (
              <tr key={w.id}><td className="whitespace-nowrap tabular-nums">{w.customer.phone}</td><td>{w.customer.name ?? <span className="text-muted">Not given</span>}</td><td><Places all={placesOf(w.id)} /></td><td className="text-right tabular-nums">{fmtNum(w.balance)}</td><td className="text-right tabular-nums">{fmtRupees(pointsToPaise(w.balance, merchant))}</td><td className="whitespace-nowrap">{fmtDate(w.createdAt)}</td></tr>
            ))}
          </Table>
        ) : <Empty>{q || place ? "Nobody matches that search." : "Customers appear here after their first scan."}</Empty>}
        <Pager page={page} total={total} size={SIZE} href={(n) => `/dashboard/customers?${new URLSearchParams({ q, place, page: String(n) })}`} />
      </Section>
    </>
  );
}
