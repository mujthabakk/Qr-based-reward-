import { ActionButton, ApiForm } from "@/components/forms";
import { Empty, Field, PageHead, Section } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtNum, fmtRupees } from "@/lib/format";
import { pageOwner } from "@/lib/session";

type P = { name: string; sku: string | null; points: number | null; minRedeemPaise: number | null; categoryId: string | null };

export default async function Products() {
  const { merchantId, merchant } = await pageOwner();
  const [products, categories] = await Promise.all([
    db.product.findMany({ where: { merchantId, archivedAt: null }, include: { category: true, _count: { select: { qrCodes: true } } }, orderBy: { createdAt: "desc" } }),
    db.category.findMany({ where: { merchantId }, include: { _count: { select: { products: { where: { archivedAt: null } } } } }, orderBy: { name: "asc" } }),
  ]);
  const fields = (p?: P) => (
    <>
      <Field label="Product name"><input className="input" name="name" required maxLength={120} defaultValue={p?.name} /></Field>
      <Field label="Points" help="Leave empty to use the category's points"><input className="input" name="points" inputMode="numeric" defaultValue={p?.points ?? ""} /></Field>
      <Field label="Category"><select className="input" name="categoryId" defaultValue={p?.categoryId ?? ""}><option value="">None</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name} ({fmtNum(c.points)} points)</option>)}</select></Field>
      <Field label="SKU (optional)"><input className="input" name="sku" maxLength={60} defaultValue={p?.sku ?? ""} /></Field>
      <Field label="Minimum redeem amount in ₹ (optional)" help={`Customers who scan this product can redeem from this amount. If they scan several products, the lowest amount applies. Leave empty to use the shop's minimum, ${fmtNum(merchant.minRedeemPoints)} points`}><input className="input" name="minRedeemRupees" inputMode="numeric" defaultValue={p?.minRedeemPaise ? p.minRedeemPaise / 100 : ""} /></Field>
    </>
  );
  const grid = "grid gap-4 sm:grid-cols-2";
  return (
    <>
      <PageHead title="Products" />
      <Section title="Add a product"><ApiForm action="/api/products" submit="Add product" done="Product added" reset className={grid}>{fields()}</ApiForm></Section>
      <Section title="Your products" note="Changing the points also changes stickers that are printed but not scanned yet.">
        {!products.length && <Empty>No products yet. Add your first one above.</Empty>}
        <ul className="divide-y divide-line">
          {products.map((p) => (
            <li key={p.id} className="py-4">
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <span><strong className="text-lg">{p.name}</strong>{p.sku && <span className="ml-2 text-sm text-muted">{p.sku}</span>}</span>
                <span><strong>{fmtNum(p.points ?? p.category?.points ?? 0)}</strong> points{p.points === null && ` (from ${p.category?.name})`}<span className="text-muted">, {fmtNum(p._count.qrCodes)} QR codes{p.minRedeemPaise !== null && `, redeem from ${fmtRupees(p.minRedeemPaise)}`}</span></span>
              </div>
              <div className="mt-2 flex flex-wrap items-start gap-2">
                <details className="open:w-full"><summary className="btn btn-plain btn-sm">Edit</summary><div className="mt-3 rounded-lg bg-page p-4"><ApiForm action={`/api/products/${p.id}`} method="PATCH" submit="Save changes" className={grid}>{fields(p)}</ApiForm></div></details>
                <ActionButton action={`/api/products/${p.id}`} method="DELETE" confirm="Remove it? Printed stickers keep working." className="btn btn-danger btn-sm">Remove</ActionButton>
              </div>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Categories" note="Give many products the same points in one place.">
        <ul className="mb-5 divide-y divide-line">
          {categories.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
              <span><strong>{c.name}</strong> <span className="text-muted">{c._count.products} {c._count.products === 1 ? "product" : "products"}</span></span>
              <div className="flex flex-wrap items-center gap-2">
                <ApiForm action={`/api/categories/${c.id}`} method="PATCH" submit="Save" className="flex flex-wrap items-center gap-2"><input aria-label={`Points for ${c.name}`} className="input w-28!" name="points" inputMode="numeric" defaultValue={c.points} /></ApiForm>
                <ActionButton action={`/api/categories/${c.id}`} method="DELETE" confirm="Delete?" className="btn btn-danger btn-sm">Delete</ActionButton>
              </div>
            </li>
          ))}
        </ul>
        <ApiForm action="/api/categories" submit="Add category" done="Category added" reset className={grid}>
          <Field label="Category name"><input className="input" name="name" required maxLength={60} /></Field>
          <Field label="Points"><input className="input" name="points" inputMode="numeric" required /></Field>
        </ApiForm>
      </Section>
    </>
  );
}
