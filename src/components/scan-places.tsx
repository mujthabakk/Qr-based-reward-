import Link from "next/link";
import { Empty, Section, Table } from "@/components/ui";
import { fmtNum } from "@/lib/format";
import type { scanPlaces } from "@/lib/reports";

const SHOWN = 10;
const NUM = "text-right tabular-nums";

export function PlaceSelect({ places, value, label }: { places: string[]; value?: string; label?: string }) {
  return <select name="place" defaultValue={value} aria-label={label} className="input"><option value="">All places</option>{[...places].sort().map((p) => <option key={p}>{p}</option>)}</select>;
}

/** Where customers were when they collected, busiest place first. */
export function ScanPlaces({ data: { places, unknown } }: { data: Awaited<ReturnType<typeof scanPlaces>> }) {
  return (
    <Section title="Where customers scan" note="The nearest town to the customer's phone. Press a place to see its report.">
      {places.length ? (
        <Table head={["Place", { label: "Scans", right: true }, { label: "Customers", right: true }, { label: "Points", right: true }]}>
          {places.slice(0, SHOWN).map((p) => (
            <tr key={p.place}><td><Link className="link" href={`/dashboard/reports?period=all&place=${encodeURIComponent(p.place)}`}>{p.place}</Link></td><td className={NUM}>{fmtNum(p.scans)}</td><td className={NUM}>{fmtNum(p.customers)}</td><td className={NUM}>{fmtNum(p.points)}</td></tr>
          ))}
        </Table>
      ) : <Empty>No locations yet. A place appears here when a customer collects points and allows location on their phone.</Empty>}
      {places.length > SHOWN && <p className="mt-3 text-sm"><Link className="link" href="/dashboard/reports?period=all">See all {fmtNum(places.length)} places in Reports</Link></p>}
      {unknown > 0 && <p className="mt-3 text-sm text-muted">{unknown === 1 ? "1 scan has" : `${fmtNum(unknown)} scans have`} no location: the customer did not share it, or it was before this was added.</p>}
    </Section>
  );
}
