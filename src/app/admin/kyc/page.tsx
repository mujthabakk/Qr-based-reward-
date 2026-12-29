import Link from "next/link";
import { Badge, Empty, PageHead, Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { pageAdmin } from "@/lib/session";

export default async function AdminKyc() {
  await pageAdmin();
  const rows = await db.merchantKyc.findMany({ include: { merchant: true }, orderBy: [{ status: "asc" }, { submittedAt: "desc" }], take: 100 });
  return (
    <>
      <PageHead title="KYC" />
      <Section title="Business and bank details" note="A shop can add money to its reward balance only after you approve its details. Open a shop to see and check them.">
        {rows.length ? (
          <Table head={["Shop", "Legal name", "Bank account", "Sent on", "Status"]}>
            {rows.map((k) => <tr key={k.merchantId}><td><Link className="link" href={`/admin/merchants/${k.merchantId}`}>{k.merchant.name}</Link></td><td>{k.legalName}</td><td className="whitespace-nowrap">•••• {k.accountEnd}, {k.ifsc}</td><td className="whitespace-nowrap">{fmtDate(k.submittedAt)}</td><td>{k.status === "VERIFIED" ? <Badge tone="ok">Approved</Badge> : k.status === "REJECTED" ? <Badge tone="bad">Sent back</Badge> : <Badge tone="info">Waiting for you</Badge>}</td></tr>)}
          </Table>
        ) : <Empty>No shop has sent its details yet.</Empty>}
      </Section>
    </>
  );
}
