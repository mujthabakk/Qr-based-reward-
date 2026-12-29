import Link from "next/link";
import { ActionButton, ApiForm } from "@/components/forms";
import { Empty, Field, Notice, PageHead, Pager, Section } from "@/components/ui";
import { MAX_BATCH } from "@/lib/constants";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { fmtDate, fmtNum } from "@/lib/format";
import { usage } from "@/lib/plans";
import { pageOwner } from "@/lib/session";
import { SIZES } from "@/lib/stickers";

const SIZE = 20;

export default async function Qr({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const { merchantId, merchant } = await pageOwner();
  const page = Math.max(1, Number((await searchParams).page) || 1);
  const [products, batches, total, used, plan] = await Promise.all([
    db.product.findMany({ where: { merchantId, archivedAt: null }, orderBy: { name: "asc" } }),
    db.qrBatch.findMany({ where: { merchantId }, include: { product: true }, orderBy: { createdAt: "desc" }, take: SIZE, skip: (page - 1) * SIZE }),
    db.qrBatch.count({ where: { merchantId } }),
    usage(merchantId), db.plan.findUnique({ where: { tier: merchant.planTier } }),
  ]);
  const counts = await db.qrCode.groupBy({ by: ["batchId", "status"], where: { batchId: { in: batches.map((b) => b.id) } }, _count: true });
  const count = (id: string, s: string) => counts.find((c) => c.batchId === id && c.status === s)?._count ?? 0;
  const host = new URL(env().NEXT_PUBLIC_APP_URL).hostname;
  return (
    <>
      <PageHead title="QR stickers" />
      {["localhost", "127.0.0.1"].includes(host) && <Notice tone="bad"><strong>Do not print these for real products yet.</strong> The app address is still {host}, and it is printed inside every QR code. Set NEXT_PUBLIC_APP_URL to your live domain first.</Notice>}
      <Section title="Make a new batch" note={`One QR code for each product unit. This month: ${fmtNum(used.qrThisMonth)} of ${plan?.maxQrPerMonth ? fmtNum(plan.maxQrPerMonth) : "unlimited"} used.`}>
        {products.length ? (
          <ApiForm action="/api/batches" submit="Make QR codes" done="Batch ready. Download it below." reset className="grid gap-4 sm:grid-cols-3">
            <Field label="Product"><select className="input" name="productId" required>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
            <Field label="How many" help={`Up to ${fmtNum(MAX_BATCH)} at a time`}><input className="input" name="quantity" type="number" min={1} max={MAX_BATCH} required /></Field>
            <Field label="Note (optional)"><input className="input" name="note" maxLength={120} /></Field>
          </ApiForm>
        ) : <p><Link className="link" href="/dashboard/products">Add a product</Link> first.</p>}
      </Section>
      <Section title="Batches" note="Print at 100% size on A4 sticker paper. Put each sticker inside the pack or under a seal, so it cannot be scanned before the product is bought.">
        {!batches.length && <Empty>No batches yet.</Empty>}
        <ul className="divide-y divide-line">
          {batches.map((b) => {
            const unused = count(b.id, "UNUSED");
            const parts = Math.ceil(b.quantity / 1000);
            return (
              <li key={b.id} className="grid gap-3 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                  <span><strong className="text-lg">{b.product.name}</strong> <span className="text-muted">{fmtDate(b.createdAt)}{b.note && `, ${b.note}`}</span></span>
                  <span>{fmtNum(count(b.id, "USED"))} of {fmtNum(b.quantity)} scanned{count(b.id, "VOID") > 0 && <span className="text-bad">, {fmtNum(count(b.id, "VOID"))} cancelled</span>}</span>
                </div>
                {unused > 0 && (
                  <div className="flex flex-wrap items-end gap-3">
                    <form action={`/api/batches/${b.id}/pdf`} className="flex flex-wrap items-end gap-2">
                      <select name="size" aria-label="Sticker size" defaultValue="m" className="input w-auto!">{Object.entries(SIZES).map(([k, s]) => <option key={k} value={k}>{s.label}, {s.cols * s.rows} per sheet</option>)}</select>
                      {parts > 1 && <select name="part" aria-label="Part" className="input w-auto!">{Array.from({ length: parts }, (_, i) => <option key={i} value={i + 1}>Stickers {fmtNum(i * 1000 + 1)} to {fmtNum(Math.min(b.quantity, (i + 1) * 1000))}</option>)}</select>}
                      <button className="btn btn-primary">Download PDF</button>
                    </form>
                    <ActionButton action={`/api/batches/${b.id}/void`} confirm={`Cancel ${fmtNum(unused)} unused stickers for good?`} className="btn btn-danger">Cancel unused</ActionButton>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <Pager page={page} total={total} size={SIZE} href={(p) => `/dashboard/qr?page=${p}`} />
      </Section>
    </>
  );
}
