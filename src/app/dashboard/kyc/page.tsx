import { notFound } from "next/navigation";
import { ApiForm } from "@/components/forms";
import { Field, Notice, PageHead, Section } from "@/components/ui";
import { db } from "@/lib/db";
import { paymentsOn } from "@/lib/env";
import { fmtDate } from "@/lib/format";
import { BUSINESS_TYPES } from "@/lib/kyc-input";
import { pageOwner } from "@/lib/session";

export default async function Kyc() {
  const { merchantId } = await pageOwner();
  if (!paymentsOn()) notFound();
  const k = await db.merchantKyc.findUnique({ where: { merchantId } });
  const again = k && "Type it again to change your details";
  return (
    <>
      <PageHead title="KYC and bank" />
      {k?.status === "VERIFIED" && <Notice tone="ok"><strong>Approved</strong> on {fmtDate(k.reviewedAt!)}. You can add money to your reward balance. Changing anything here sends it for approval again.</Notice>}
      {k?.status === "SUBMITTED" && <Notice><strong>Sent for approval</strong> on {fmtDate(k.submittedAt)}. Scan It is checking your details.</Notice>}
      {k?.status === "REJECTED" && <Notice tone="bad"><strong>Please fix this and send again:</strong> {k.reason}</Notice>}
      <ApiForm action="/api/kyc" submit="Send for approval" done="Sent" className="grid gap-0">
        <Section title="Business">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Legal name" help="As on the PAN card"><input className="input" name="legalName" required maxLength={120} defaultValue={k?.legalName} /></Field>
            <Field label="Business type"><select className="input" name="businessType" defaultValue={k?.businessType}>{BUSINESS_TYPES.map((b) => <option key={b}>{b}</option>)}</select></Field>
            <Field label="PAN" help={k ? `Saved: ends in ${k.panEnd}. ${again}` : "10 characters"}><input className="input uppercase" name="pan" required maxLength={12} autoComplete="off" /></Field>
            <Field label="GSTIN (optional)"><input className="input uppercase" name="gstin" maxLength={20} autoComplete="off" defaultValue={k?.gstin ?? ""} /></Field>
            <div className="sm:col-span-2"><Field label="Address"><input className="input" name="address" required maxLength={300} defaultValue={k?.address} /></Field></div>
          </div>
        </Section>
        <Section title="Bank account" note="Used to return any reward balance you do not use. Scan It never takes money from this account.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Account holder"><input className="input" name="accountName" required maxLength={120} defaultValue={k?.accountName} /></Field>
            <Field label="IFSC"><input className="input uppercase" name="ifsc" required maxLength={15} autoComplete="off" defaultValue={k?.ifsc} /></Field>
            <Field label="Account number" help={k ? `Saved: ends in ${k.accountEnd}. ${again}` : undefined}><input className="input" name="account" required inputMode="numeric" maxLength={24} autoComplete="off" /></Field>
            <Field label="Account number again"><input className="input" name="account2" required inputMode="numeric" maxLength={24} autoComplete="off" /></Field>
          </div>
        </Section>
      </ApiForm>
    </>
  );
}
