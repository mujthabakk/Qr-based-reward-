import { ActionButton } from "@/components/forms";
import { Badge, Empty, PageHead, Section } from "@/components/ui";
import type { AlertType } from "@/generated/prisma/enums";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/format";
import { pageOwner } from "@/lib/session";

const TITLES: Record<AlertType, string> = { QR_RESCANNED: "Used sticker scanned again and again", DEVICE_VELOCITY: "Many scans from one phone", PIN_FAILURES: "Wrong PIN entered repeatedly" };

export default async function Alerts() {
  const { merchantId } = await pageOwner();
  const alerts = await db.fraudAlert.findMany({ where: { merchantId }, include: { qrCode: { include: { product: true } } }, orderBy: [{ resolvedAt: { sort: "desc", nulls: "first" } }, { createdAt: "desc" }], take: 100 });
  return (
    <>
      <PageHead title="Alerts" />
      <Section title="Suspicious activity" note="Used stickers never pay out twice. These alerts help you spot copied stickers or misuse.">
        {!alerts.length && <Empty>Nothing suspicious so far.</Empty>}
        <ul className="divide-y divide-line">
          {alerts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div className="max-w-prose"><p><strong className="mr-2">{TITLES[a.type]}</strong>{a.resolvedAt ? <Badge>Checked</Badge> : <Badge tone="bad">New</Badge>}</p><p>{a.message}{a.qrCode && ` Product: ${a.qrCode.product.name}.`}</p><p className="text-sm text-muted">{fmtDateTime(a.createdAt)}</p></div>
              {!a.resolvedAt && <ActionButton action={`/api/alerts/${a.id}`} method="PATCH">Mark as checked</ActionButton>}
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
