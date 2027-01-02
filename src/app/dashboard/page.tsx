import Link from "next/link";
import { ServiceOverview } from "./service-overview";
import { PlaceSelect, ScanPlaces } from "@/components/scan-places";
import { TrendChart } from "@/components/trend-chart";
import { Empty, Field, PageHead, Section, Table } from "@/components/ui";
import { fmtNum, maskPhone } from "@/lib/format";
import { overview, scanPlaces, series, type Period } from "@/lib/reports";
import { pageOwner } from "@/lib/session";

const PERIODS: Record<Period, string> = { day: "Daily", week: "Weekly", month: "Monthly" };

export default async function Overview({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { merchantId, merchant } = await pageOwner();
  const asked = (await searchParams).period;
  const period: Period = asked === "week" || asked === "month" ? asked : "day";
  if (merchant.kind === "SERVICE") return <ServiceOverview merchantId={merchantId} period={period} />;
  const [o, rows, places] = await Promise.all([overview(merchantId), series(merchantId, period), scanPlaces(merchantId)]);

  if (!o.generated) {
    return (
      <>
        <PageHead title="Welcome to Scan It" />
        <Section title="Get your first sticker on a product">
          <ol className="grid list-decimal gap-3 pl-5">
            <li><Link className="link" href="/dashboard/settings">Set what points are worth</Link></li>
            <li><Link className="link" href="/dashboard/products">Add a product and its points</Link></li>
            <li><Link className="link" href="/dashboard/qr">Make QR codes and print the stickers</Link></li>
            <li><Link className="link" href="/dashboard/staff">Set a PIN so you can redeem points at the counter</Link></li>
          </ol>
        </Section>
      </>
    );
  }

  const stats = [
    ["QR codes made", o.generated], ["Scanned", o.scanned], ["Not scanned yet", o.pending], ["Points given", o.issued], ["Points redeemed", o.redeemed],
  ] as const;
  return (
    <>
      <PageHead title="Overview" />
      <dl className="card mb-6 grid grid-cols-2 gap-px overflow-hidden bg-line sm:grid-cols-3 lg:grid-cols-5">
        {stats.map(([label, n]) => (
          <div key={label} className="bg-white p-4"><dt className="text-sm text-muted">{label}</dt><dd className="mt-1 text-3xl font-bold leading-tight">{fmtNum(n)}</dd></div>
        ))}
        <div className="bg-white sm:hidden" />
        <div className="hidden bg-white sm:block lg:hidden" />
      </dl>
      <nav aria-label="Chart period" className="mb-3 flex gap-2">
        {(Object.keys(PERIODS) as Period[]).map((p) => (
          <Link key={p} href={`/dashboard?period=${p}`} scroll={false} aria-current={p === period ? "true" : undefined} className={`btn btn-sm ${p === period ? "btn-primary" : "btn-plain"}`}>{PERIODS[p]}</Link>
        ))}
      </nav>
      <div className="mb-6 grid gap-6 xl:grid-cols-2">
        <TrendChart title="Stickers scanned" rows={rows} period={period} series={[{ key: "scans", label: "Scans", color: "#1f6bff" }]} />
        <TrendChart title="Points given and redeemed" rows={rows} period={period} series={[{ key: "issued", label: "Given", color: "#1f6bff" }, { key: "redeemed", label: "Redeemed", color: "#eb6834" }]} />
      </div>
      <div className="grid gap-x-6 xl:grid-cols-2">
        <Section title="Top products">
          {o.topProducts.length ? (
            <Table head={["Product", { label: "Scans", right: true }, { label: "Points", right: true }]}>
              {o.topProducts.map((p) => <tr key={p.id}><td>{p.name}</td><td className="text-right tabular-nums">{fmtNum(p.scans)}</td><td className="text-right tabular-nums">{fmtNum(p.points)}</td></tr>)}
            </Table>
          ) : <Empty>No scans yet.</Empty>}
        </Section>
        <Section title="Top customers">
          {o.topCustomers.length ? (
            <Table head={["Customer", { label: "Scans", right: true }, { label: "Points", right: true }]}>
              {o.topCustomers.map((c) => <tr key={c.id}><td>{c.name ?? maskPhone(c.phone)}</td><td className="text-right tabular-nums">{fmtNum(c.scans)}</td><td className="text-right tabular-nums">{fmtNum(c.points)}</td></tr>)}
            </Table>
          ) : <Empty>No customers yet.</Empty>}
        </Section>
      </div>
      <ScanPlaces data={places} />
      <Section title="Export" note="Leave the dates empty to export everything. With a place chosen, customers and redemptions are those of people who have collected there.">
        <form action="/api/export" className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="What"><select name="kind" className="input"><option value="scans">Scans</option><option value="customers">Customers</option><option value="redemptions">Redemptions</option><option value="qr">All QR codes</option></select></Field>
          <Field label="Place"><PlaceSelect places={places.places.map((p) => p.place)} /></Field>
          <Field label="From"><input type="date" name="from" className="input" /></Field>
          <Field label="To"><input type="date" name="to" className="input" /></Field>
          <div className="flex gap-2"><button name="format" value="xlsx" className="btn btn-primary">Excel</button><button name="format" value="csv" className="btn btn-plain">CSV</button></div>
        </form>
      </Section>
    </>
  );
}
