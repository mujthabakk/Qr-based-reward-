import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/auth-shell";
import { ApiForm } from "@/components/forms";
import { Field } from "@/components/ui";

export const metadata: Metadata = { title: "Shop log in" };

export default function Login() {
  return (
    <AuthShell title="Shop log in" sub="For shop owners and staff.">
      <ApiForm action="/api/merchant/login" submit="Log in">
        <Field label="Email"><input className="input" name="email" type="email" autoComplete="username" required /></Field>
        <Field label="Password"><input className="input" name="password" type="password" autoComplete="current-password" required /></Field>
      </ApiForm>
      <p className="mt-5 flex flex-wrap justify-between gap-3"><Link className="link" href="/merchant/forgot">Forgot password?</Link><Link className="link" href="/merchant/register">Create a shop account</Link></p>
    </AuthShell>
  );
}
