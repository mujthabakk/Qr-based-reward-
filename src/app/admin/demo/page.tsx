import { ActionButton } from "@/components/forms";
import { Badge, Empty, PageHead, Section } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { pageAdmin } from "@/lib/session";

export default async function Demo() {
  await pageAdmin();
  const rows = await db.demoRequest.findMany({ orderBy: [{ handledAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }], take: 200 });
  return (
    <>
      <PageHead title="Demo requests" />
      <Section title="From the landing page">
        {!rows.length && <Empty>No requests yet.</Empty>}
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="max-w-prose"><p><strong className="mr-2">{r.business}</strong>{r.handledAt ? <Badge>Contacted</Badge> : <Badge tone="info">New</Badge>}</p><p>{r.name}, <a className="link" href={`tel:${r.phone.replace(/[^+\d]/g, "")}`}>{r.phone}</a>{r.city && `, ${r.city}`}</p>{r.message && <p className="break-words">{r.message}</p>}<p className="text-sm text-muted">{fmtDateTime(r.createdAt)}</p></div>
              {!r.handledAt && <ActionButton action={`/api/admin/demo/${r.id}`} method="PATCH">Mark as contacted</ActionButton>}
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
