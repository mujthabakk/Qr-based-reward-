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
