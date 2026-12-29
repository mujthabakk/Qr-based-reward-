import { ApiForm } from "@/components/forms";
import { Field, PageHead, Section } from "@/components/ui";
import { fmtNum, fmtRupees, pointsToPaise } from "@/lib/format";
import { pageOwner } from "@/lib/session";

export default async function Settings() {
  const { merchant: m } = await pageOwner();
  return (
    <>
      <PageHead title="Settings" />
      <Section title="Points and shop" note={`Now: ${fmtNum(m.conversionPoints)} ${m.conversionPoints === 1 ? "point" : "points"} = ${fmtRupees(m.conversionPaise)}. The smallest redemption is ${fmtNum(m.minRedeemPoints)} points, worth ${fmtRupees(pointsToPaise(m.minRedeemPoints, m))}.`}>
        <ApiForm action="/api/settings" method="PATCH" submit="Save settings" className="grid gap-4 sm:grid-cols-2">
          <Field label="This many points"><input className="input" name="conversionPoints" inputMode="numeric" required defaultValue={m.conversionPoints} /></Field>
          <Field label="are worth this many rupees" help="A change applies to points customers already hold"><input className="input" name="conversionRupees" inputMode="decimal" required defaultValue={m.conversionPaise / 100} /></Field>
          <Field label="Minimum points to redeem" help={m.kind === "PRODUCT" ? "A product can have its own minimum, set on the Products page" : undefined}><input className="input" name="minRedeemPoints" inputMode="numeric" required defaultValue={m.minRedeemPoints} /></Field>
          <Field label="Points expire after (days)" help="Leave empty for never. Applies to points earned from now on"><input className="input" name="pointsExpiryDays" inputMode="numeric" defaultValue={m.pointsExpiryDays ?? ""} /></Field>
          <Field label="Business name" help={m.kind === "PRODUCT" ? "Printed on stickers" : "Customers see this"}><input className="input" name="name" required maxLength={80} defaultValue={m.name} /></Field>
          <Field label="City"><input className="input" name="city" required maxLength={60} defaultValue={m.city} /></Field>
          {m.kind === "PRODUCT" && <Field label="QR sticker language" help="Used the next time you download stickers. Stickers already printed keep working"><select className="input" name="stickerLang" defaultValue={m.stickerLang}><option value="en">English</option><option value="ml">മലയാളം (Malayalam)</option></select></Field>}
        </ApiForm>
      </Section>
    </>
  );
}
