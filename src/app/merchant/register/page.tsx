import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ApiForm } from "@/components/forms";
import { PhoneFields } from "@/components/otp-login";
import { Field } from "@/components/ui";
import { db } from "@/lib/db";

export const metadata: Metadata = { title: "Create a shop account" };
export const dynamic = "force-dynamic";

export default async function Register() {
  const trial = await db.plan.findUnique({ where: { tier: "TRIAL" } });
  return (
    <AuthShell title="Create your shop account" sub={trial ? `Free for ${trial.durationDays} days. No card needed.` : undefined}>
      <ApiForm action="/api/merchant/register" submit="Start free trial" goTo="/dashboard">
        <Field label="Business name"><input className="input" name="business" autoComplete="organization" required maxLength={80} /></Field>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">What is your business?</legend>
          <div className="grid gap-2">
            {[["PRODUCT", "Product brand", "Paint, putty, food packs. A QR sticker on every pack."], ["SERVICE", "Shop or service", "Salon, supermarket. Points for the amount spent."]].map(([v, name, help]) => (
              <label key={v} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 has-checked:border-blue has-checked:bg-sky">
                <input type="radio" name="kind" value={v} required className="mt-1 accent-blue" /><span><strong className="block">{name}</strong><span className="text-sm text-muted">{help}</span></span>
              </label>
            ))}
          </div>
        </fieldset>
        <Field label="City"><input className="input" name="city" autoComplete="address-level2" required maxLength={60} /></Field>
        <Field label="Your name"><input className="input" name="name" autoComplete="name" required maxLength={80} /></Field>
        <PhoneFields label="Mobile number" />
        <Field label="Email"><input className="input" name="email" type="email" autoComplete="username" required /></Field>
        <Field label="Password" help="At least 8 characters"><input className="input" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></Field>
      </ApiForm>
      <p className="mt-5">Already have an account? <Link className="link" href="/merchant/login">Log in</Link></p>
    </AuthShell>
  );
}
