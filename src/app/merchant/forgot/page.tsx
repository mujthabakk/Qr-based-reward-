import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { ApiForm } from "@/components/forms";
import { Field } from "@/components/ui";

export const metadata: Metadata = { title: "Forgot password" };

export default function Forgot() {
  return (
    <AuthShell title="Forgot your password?" sub="We will email you a link to choose a new one.">
      <ApiForm action="/api/merchant/forgot" submit="Email me a link" done="If that email has an account, the link is on its way.">
        <Field label="Email"><input className="input" name="email" type="email" autoComplete="username" required /></Field>
      </ApiForm>
    </AuthShell>
  );
}
