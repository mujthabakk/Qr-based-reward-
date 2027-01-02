import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Empty, Field, Notice, PageHead, Section, Table } from "@/components/ui";
import { AppError } from "@/lib/errors";
import { fmtDateTime, fmtNum, fmtRupees } from "@/lib/format";
import { GROUPS, moneyReport, NO_PLACE, NO_PLACE_LABEL, PERIODS, reportFilter, reportItems, reportPlaces, type Totals } from "@/lib/money-report";
import { KINDS } from "@/lib/report-files";
import { pageOwner } from "@/lib/session";

export const metadata: Metadata = { title: "Reports" };

const SHOWN = 31;
const NUM = "text-right tabular-nums";

function TotalsTable({ first, rows, total }: { first: string; rows: ({ label: string } & Totals)[]; total: Totals }) {
  const cells = (t: Totals) => <><td className={NUM}>{fmtNum(t.coupons)}</td><td className={NUM}>{fmtNum(t.given)}</td><td className={NUM}>{fmtNum(t.redeemed)}</td><td className={NUM}>{fmtRupees(t.paise)}</td></>;
  if (!rows.length) return <Empty>Nothing in this period.</Empty>;
  return (
    <>
      <Table head={[first, { label: "Coupons used", right: true }, { label: "Points given", right: true }, { label: "Points redeemed", right: true }, { label: "Spent", right: true }]}>
        {rows.slice(0, SHOWN).map((r, i) => <tr key={i}><td>{r.label}</td>{cells(r)}</tr>)}
        <tr className="font-bold"><td>Total</td>{cells(total)}</tr>
      </Table>
      <More n={rows.length} />
    </>
  );
}

const More = ({ n }: { n: number }) => n > SHOWN && <p className="mt-3 text-sm text-muted">Showing {SHOWN} of {fmtNum(n)}. Download the report to see them all.</p>;

export default async function Reports({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { merchantId, merchant } = await pageOwner();
  const f = reportFilter(await searchParams);
  const [items, places, r] = await Promise.all([
    reportItems(merchantId),
    reportPlaces(merchantId),
    moneyReport(merchant, f).catch((e) => { if (e instanceof AppError) notFound(); throw e; }),
  ]);
  const service = merchant.kind === "SERVICE";
  const item = service ? "Purchase QR" : "Product";
  const stats = [
    ["Coupons used", fmtNum(r.total.coupons)], ["Points given", fmtNum(r.total.given)], ["Points redeemed", fmtNum(r.total.redeemed)], ["Rupees spent", fmtRupees(r.total.paise)],
  ];
  return (
    <>
      <PageHead title="Reports" />
      <Section title="Choose what to include" note="The downloads use the choices below.">
        <form action="/dashboard/reports" className="group grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Period"><select name="period" defaultValue={f.period} className="input">{Object.entries(PERIODS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <Field label={item}><select name="item" defaultValue={f.item} className="input"><option value="">All</option>{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</select></Field>
          <Field label="Place"><select name="place" defaultValue={f.place} className="input"><option value="">All</option>{places.map((p) => <option key={p}>{p}</option>)}<option value={NO_PLACE}>{NO_PLACE_LABEL}</option></select></Field>
          <Field label="Show totals by"><select name="group" defaultValue={f.group} className="input">{Object.entries(GROUPS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
          <div className="hidden gap-4 group-has-[option[value=custom]:checked]:grid sm:col-span-2 sm:grid-cols-2 lg:col-span-4 lg:grid-cols-4">
            <Field label="From"><input type="date" name="from" defaultValue={f.from} className="input" /></Field>
            <Field label="To"><input type="date" name="to" defaultValue={f.to} className="input" /></Field>
          </div>
          <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
            <button className="btn btn-primary">Show report</button>
            <button formAction="/api/report" name="format" value="xlsx" className="btn btn-plain">Download Excel</button>
            <button formAction="/api/report" name="format" value="pdf" className="btn btn-plain">Download PDF</button>
            <button formAction="/api/report" name="format" value="csv" className="btn btn-plain">Download CSV</button>
          </div>
        </form>
      </Section>
      <h2 className="mb-3 text-lg">{r.period}{r.item && `, ${r.item}`}{r.place && `, ${r.place}`}</h2>
      <dl className="card mb-6 grid grid-cols-2 gap-px overflow-hidden bg-line lg:grid-cols-4">
        {stats.map(([label, n]) => <div key={label} className="bg-white p-4"><dt className="text-sm text-muted">{label}</dt><dd className="mt-1 text-3xl font-bold leading-tight">{n}</dd></div>)}
      </dl>
      {r.waiting.count > 0 && <Notice>{r.waiting.count === 1 ? "1 UPI request is" : `${fmtNum(r.waiting.count)} UPI requests are`} still to be paid ({fmtRupees(r.waiting.paise)}). Not counted as spent yet.</Notice>}
      <Section title={`By ${GROUPS[f.group].toLowerCase()}`}><TotalsTable first={GROUPS[f.group]} rows={r.byPeriod} total={r.total} /></Section>
      <Section title={service ? "By purchase QR" : "By product"} note={`A customer's points are all in one wallet. The points that expire first are spent first, and that decides which ${service ? "QR" : "product"} the money is counted under.`}>
        <TotalsTable first={item} rows={r.byItem} total={r.total} />
      </Section>
      <Section title="By place" note="The nearest town to the customer when they collected, most scans first. Money is counted under the place where its points were collected.">
        <TotalsTable first="Place" rows={r.byPlace} total={r.total} />
      </Section>
      <Section title="Redemptions" note={f.item || f.place ? "Only the part of each redemption that matches your choices above." : undefined}>
        {r.redemptions.length ? (
          <>
            <Table head={["Date", "Customer", "Paid as", { label: "Points", right: true }, { label: "Spent", right: true }]}>
              {r.redemptions.slice(0, SHOWN).map((x, i) => (
                <tr key={i}><td className="whitespace-nowrap">{fmtDateTime(x.at)}</td><td>{x.name ?? x.phone}</td><td>{KINDS[x.kind]}</td><td className={NUM}>{fmtNum(x.points)}</td><td className={NUM}>{fmtRupees(x.paise)}</td></tr>
              ))}
            </Table>
            <More n={r.redemptions.length} />
          </>
        ) : <Empty>No points were redeemed in this period.</Empty>}
      </Section>
    </>
  );
}
