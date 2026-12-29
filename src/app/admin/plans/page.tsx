import { ApiForm } from "@/components/forms";
import { Field, PageHead, Section } from "@/components/ui";
import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/session";

export default async function Plans() {
  await pageAdmin();
  const plans = await db.plan.findMany({ orderBy: { pricePaise: "asc" } });
  return (
    <>
      <PageHead title="Plans" />
      <p className="mb-6 text-muted">Changes show on the landing page at once and apply to current merchants. Leave a limit empty for unlimited.</p>
      {plans.map((p) => (
        <Section key={p.tier} title={p.name}>
          <ApiForm action={`/api/admin/plans/${p.tier}`} method="PATCH" submit="Save plan" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Field label="Price (₹)"><input className="input" name="priceRupees" inputMode="numeric" required defaultValue={p.pricePaise / 100} /></Field>
            <Field label="Days"><input className="input" name="durationDays" inputMode="numeric" required defaultValue={p.durationDays} /></Field>
            <Field label="Products"><input className="input" name="maxProducts" inputMode="numeric" defaultValue={p.maxProducts ?? ""} /></Field>
            <Field label="QR codes a month"><input className="input" name="maxQrPerMonth" inputMode="numeric" defaultValue={p.maxQrPerMonth ?? ""} /></Field>
            <Field label="Customers"><input className="input" name="maxCustomers" inputMode="numeric" defaultValue={p.maxCustomers ?? ""} /></Field>
          </ApiForm>
        </Section>
      ))}
    </>
  );
}
