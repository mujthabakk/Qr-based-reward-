import Link from "next/link";
import { PlaceSelect, ScanPlaces } from "@/components/scan-places";
import { TrendChart } from "@/components/trend-chart";
import { Empty, Field, PageHead, Section, Table } from "@/components/ui";
import { fmtNum, maskPhone } from "@/lib/format";
import { purchaseOverview, scanPlaces, series, type Period } from "@/lib/reports";

const PERIODS: Record<Period, string> = { day: "Daily", week: "Weekly", month: "Monthly" };

/** The Overview page for salons, supermarkets and other shops that reward the amount spent. */
export async function ServiceOverview({ merchantId, period }: { merchantId: string; period: Period }) {
  const [o, rows, places] = await Promise.all([purchaseOverview(merchantId), series(merchantId, period), scanPlaces(merchantId)]);
  if (!o.qrs) {
    return (
      <>
        <PageHead title="Welcome to Scan It" />
        <Section title="Give your first points">
          <ol className="grid list-decimal gap-3 pl-5">
            <li><Link className="link" href="/dashboard/settings">Check what points are worth</Link></li>
            <li><Link className="link" href="/dashboard/purchase-qr">Set points for a purchase amount and make its QR</Link></li>
            <li><Link className="link" href="/dashboard/staff">Set a PIN so you can redeem points at the counter</Link></li>
          </ol>
        </Section>
      </>
    );
  }
  return (
    <>
      <PageHead title="Overview" />
      <dl className="card mb-6 grid grid-cols-2 gap-px overflow-hidden bg-line lg:grid-cols-4">
        {([["Customers", o.customers], ["QR scans", o.scans], ["Points given", o.issued], ["Points redeemed", o.redeemed]] as const).map(([label, n]) => (
          <div key={label} className="bg-white p-4"><dt className="text-sm text-muted">{label}</dt><dd className="mt-1 text-3xl font-bold leading-tight">{fmtNum(n)}</dd></div>
        ))}
      </dl>
      <nav aria-label="Chart period" className="mb-3 flex gap-2">
        {(Object.keys(PERIODS) as Period[]).map((p) => <Link key={p} href={`/dashboard?period=${p}`} scroll={false} aria-current={p === period ? "true" : undefined} className={`btn btn-sm ${p === period ? "btn-primary" : "btn-plain"}`}>{PERIODS[p]}</Link>)}
      </nav>
      <div className="mb-6"><TrendChart title="Points given and redeemed" rows={rows} period={period} series={[{ key: "issued", label: "Given", color: "#1f6bff" }, { key: "redeemed", label: "Redeemed", color: "#eb6834" }]} /></div>
      <Section title="Top customers">
        {o.top.length ? (
          <Table head={["Customer", { label: "Scans", right: true }, { label: "Points", right: true }]}>
            {o.top.map((c) => <tr key={c.id}><td>{c.name ?? maskPhone(c.phone)}</td><td className="text-right tabular-nums">{fmtNum(c.scans)}</td><td className="text-right tabular-nums">{fmtNum(c.points)}</td></tr>)}
          </Table>
        ) : <Empty>No scans yet.</Empty>}
      </Section>
      <ScanPlaces data={places} />
      <Section title="Export" note="Leave the dates empty to export everything. With a place chosen, customers and redemptions are those of people who have collected there.">
        <form action="/api/export" className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="What"><select name="kind" className="input"><option value="purchases">Purchase QR scans</option><option value="customers">Customers</option><option value="redemptions">Redemptions</option></select></Field>
          <Field label="Place"><PlaceSelect places={places.places.map((p) => p.place)} /></Field>
          <Field label="From"><input type="date" name="from" className="input" /></Field>
          <Field label="To"><input type="date" name="to" className="input" /></Field>
          <div className="flex gap-2"><button name="format" value="xlsx" className="btn btn-primary">Excel</button><button name="format" value="csv" className="btn btn-plain">CSV</button></div>
        </form>
      </Section>
    </>
  );
}
