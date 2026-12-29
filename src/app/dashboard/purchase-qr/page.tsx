import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton, ApiForm } from "@/components/forms";
import { Badge, Empty, Field, Notice, PageHead, Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { fmtDateTime, fmtNum, fmtRupees, maskPhone, pointsToPaise } from "@/lib/format";
import { purchaseLabel } from "@/lib/points";
import { pageMember } from "@/lib/session";

type Q = { name: string | null; amountPaise: number; points: number };

/** The owner sets the amounts; staff can only open a QR to show it. */
export default async function PurchaseQrs() {
  const { merchantId, merchant: m, role } = await pageMember();
  if (m.kind !== "SERVICE") notFound();
  const owner = role === "OWNER";
  const [qrs, given, recent] = await Promise.all([
    db.purchaseQr.findMany({ where: { merchantId, ...(!owner && { active: true }) }, orderBy: { amountPaise: "asc" } }),
    db.pointsEntry.groupBy({ by: ["purchaseQrId"], where: { purchaseQr: { merchantId } }, _count: true, _sum: { points: true } }),
    owner ? db.pointsEntry.findMany({ where: { purchaseQr: { merchantId } }, include: { wallet: { include: { customer: true } }, purchaseQr: true }, orderBy: { createdAt: "desc" }, take: 30 }) : [],
  ]);
  const fields = (q?: Q) => (
    <>
      <Field label="Purchase amount (₹)" help="Show the QR to customers who spend this much or more"><input className="input" name="rupees" inputMode="numeric" required defaultValue={q ? q.amountPaise / 100 : ""} /></Field>
      <Field label="Points" help={`${fmtNum(m.conversionPoints)} ${m.conversionPoints === 1 ? "point" : "points"} = ${fmtRupees(m.conversionPaise)}. Change this in Settings`}><input className="input" name="points" inputMode="numeric" required defaultValue={q?.points ?? ""} /></Field>
      <Field label="Name (optional)" help="Customers see this, for example Bridal package"><input className="input" name="name" maxLength={80} defaultValue={q?.name ?? ""} /></Field>
    </>
  );
  const grid = "grid gap-4 sm:grid-cols-3";
  const local = ["localhost", "127.0.0.1"].includes(new URL(env().NEXT_PUBLIC_APP_URL).hostname);
  return (
    <>
      <PageHead title="Purchase QR" />
      {local && <Notice tone="bad">These QR codes open only on this computer. Set NEXT_PUBLIC_APP_URL to your live domain first.</Notice>}
      {owner && <Section title="Make a QR" note="Choose how many points a purchase earns. The same QR works for every customer."><ApiForm action="/api/purchase-qr" submit="Make QR" done="QR ready below" reset className={grid}>{fields()}</ApiForm></Section>}
      <Section title="Your QR codes" note="After the customer pays, open the QR and let them scan it. Show it only to people who spent enough: anyone who scans it, or a photo of it, gets the points.">
        {!qrs.length && <Empty>{owner ? "No QR codes yet. Make your first one above." : "The owner has not made a QR yet."}</Empty>}
        <ul className="divide-y divide-line">
          {qrs.map((q) => {
            const g = given.find((x) => x.purchaseQrId === q.id);
            return (
              <li key={q.id} className="py-4">
                <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
                  <div>
                    <p><strong className="mr-2 text-lg">{fmtRupees(q.amountPaise)} or more</strong>{!q.active && <Badge>Paused</Badge>}</p>
                    <p>{q.name && `${q.name}. `}<strong>{fmtNum(q.points)}</strong> points, worth {fmtRupees(pointsToPaise(q.points, m))}</p>
                    {owner && <p className="text-sm text-muted">Scanned {fmtNum(g?._count ?? 0)} times, {fmtNum(g?._sum.points ?? 0)} points given</p>}
                  </div>
                  {q.active && <Link className="btn btn-primary" href={`/purchase-qr/${q.id}`}>Show QR</Link>}
                </div>
                {owner && (
                  <div className="mt-3 flex flex-wrap items-start gap-2">
                    <details className="open:w-full"><summary className="btn btn-plain btn-sm">Edit</summary><div className="mt-3 rounded-lg bg-page p-4"><ApiForm action={`/api/purchase-qr/${q.id}`} method="PATCH" extra={{ action: "edit" }} submit="Save changes" className={grid}>{fields(q)}</ApiForm></div></details>
                    <ActionButton action={`/api/purchase-qr/${q.id}`} method="PATCH" body={{ action: "active", active: !q.active }}>{q.active ? "Pause" : "Resume"}</ActionButton>
                    <ActionButton action={`/api/purchase-qr/${q.id}`} method="PATCH" body={{ action: "renew" }} confirm="Replace the QR? The old one, and any photo or print of it, stops working.">Replace QR</ActionButton>
                    <ActionButton action={`/api/purchase-qr/${q.id}`} method="DELETE" confirm="Delete it? Points already given stay." className="btn btn-danger btn-sm">Delete</ActionButton>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </Section>
      {recent.length > 0 && (
        <Section title="Latest scans">
          <Table head={["When", "Customer", "Purchase", { label: "Points", right: true }]}>
            {recent.map((e) => <tr key={e.id}><td className="whitespace-nowrap">{fmtDateTime(e.createdAt)}</td><td>{e.wallet.customer.name ?? maskPhone(e.wallet.customer.phone)}</td><td>{e.purchaseQr ? purchaseLabel(e.purchaseQr) : e.label}</td><td className="text-right tabular-nums">{fmtNum(e.points)}</td></tr>)}
          </Table>
        </Section>
      )}
    </>
  );
}
