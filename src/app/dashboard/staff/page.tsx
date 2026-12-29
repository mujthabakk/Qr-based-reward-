import { ActionButton, ApiForm } from "@/components/forms";
import { Badge, Field, PageHead, Section } from "@/components/ui";
import { db } from "@/lib/db";
import { pageOwner } from "@/lib/session";

export default async function Staff() {
  const { merchantId, merchant, id: me } = await pageOwner();
  const users = await db.user.findMany({ where: { merchantId }, orderBy: [{ role: "asc" }, { createdAt: "asc" }] });
  return (
    <>
      <PageHead title="Staff" />
      <Section title="People" note={`Everyone confirms redemptions with their own PIN, so you can see who approved what. Staff can open only the Redeem page${merchant.kind === "SERVICE" ? " and show your purchase QR codes" : ""}.`}>
        <ul className="divide-y divide-line">
          {users.map((u) => (
            <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div><p><strong className="mr-2">{u.name}{u.id === me && " (you)"}</strong>{!u.active ? <Badge>Off</Badge> : !u.pinHash && <Badge tone="bad">No PIN</Badge>}</p><p className="text-muted">{u.email}</p></div>
              <div className="flex flex-wrap items-center gap-2">
                <ApiForm action={`/api/staff/${u.id}`} method="PATCH" submit="Set PIN" done="PIN set" reset className="flex flex-wrap items-center gap-2"><input className="input w-32!" name="pin" type="password" autoComplete="off" inputMode="numeric" pattern="\d{4,6}" title="4 to 6 digits" placeholder="4-6 digits" aria-label={`New PIN for ${u.name}`} required /></ApiForm>
                {u.role === "STAFF" && <ActionButton action={`/api/staff/${u.id}`} method="PATCH" body={{ active: !u.active }} confirm={u.active ? "Turn off this login?" : undefined}>{u.active ? "Turn off" : "Turn on"}</ActionButton>}
              </div>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="Add staff">
        <ApiForm action="/api/staff" submit="Add staff" done="Staff added" reset className="grid gap-4 sm:grid-cols-2">
          <Field label="Name"><input className="input" name="name" required maxLength={80} /></Field>
          <Field label="Email"><input className="input" name="email" type="email" autoComplete="off" required /></Field>
          <Field label="Password" help="At least 8 characters. Share it with them."><input className="input" name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
          <Field label="PIN" help="4 to 6 digits"><input className="input" name="pin" type="password" autoComplete="off" inputMode="numeric" pattern="\d{4,6}" title="4 to 6 digits" required /></Field>
        </ApiForm>
      </Section>
    </>
  );
}
