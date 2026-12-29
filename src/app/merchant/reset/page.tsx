import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { ApiForm } from "@/components/forms";
import { Field } from "@/components/ui";

export const metadata: Metadata = { title: "New password", referrer: "no-referrer" };

export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <AuthShell title="Choose a new password">
      <ApiForm action="/api/merchant/reset" submit="Save password" goTo="/merchant/login" extra={{ token }}>
        <Field label="New password" help="At least 8 characters"><input className="input" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required /></Field>
      </ApiForm>
    </AuthShell>
  );
}
