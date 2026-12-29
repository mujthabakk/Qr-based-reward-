import { ActionButton, ApiForm } from "@/components/forms";
import { Badge, Empty, Field, PageHead, Section } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtDate, fmtNum } from "@/lib/format";
import { pageOwner } from "@/lib/session";
import { istDate } from "@/lib/time";

export default async function Campaigns() {
  const { merchantId } = await pageOwner();
  const [campaigns, products, given] = await Promise.all([
    db.campaign.findMany({ where: { merchantId }, include: { product: true }, orderBy: { createdAt: "desc" } }),
    db.product.findMany({ where: { merchantId, archivedAt: null }, orderBy: { name: "asc" } }),
    db.pointsEntry.groupBy({ by: ["campaignId"], where: { campaign: { merchantId } }, _sum: { points: true } }),
  ]);
  const now = new Date();
  const productField = <Field label="Product"><select className="input" name="productId"><option value="">All products</option>{products.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>;
  const dates = (
    <>
      <Field label="First day"><input className="input" type="date" name="from" required defaultValue={istDate()} /></Field>
      <Field label="Last day"><input className="input" type="date" name="to" required /></Field>
    </>
  );
  const grid = "grid gap-4 sm:grid-cols-2";
  const name = (ph: string) => <Field label="Name" help="Customers see this in their history"><input className="input" name="name" required maxLength={80} placeholder={ph} /></Field>;
  return (
    <>
      <PageHead title="Campaigns" />
      <Section title="Multiply points" note="For example, double points for Onam week. If two overlap, the higher one counts.">
        <ApiForm action="/api/campaigns" submit="Start campaign" done="Campaign saved" reset extra={{ type: "MULTIPLIER" }} className={grid}>
          {name("Onam double points")}
          <Field label="How much"><select className="input" name="multiplierPct" defaultValue="200"><option value="150">1.5 times</option><option value="200">2 times</option><option value="300">3 times</option><option value="500">5 times</option></select></Field>
          {productField}<div className="hidden sm:block" />{dates}
        </ApiForm>
      </Section>
      <Section title="Extra points on every scan">
        <ApiForm action="/api/campaigns" submit="Start campaign" done="Campaign saved" reset extra={{ type: "FLAT_BONUS" }} className={grid}>
          {name("Launch bonus")}<Field label="Bonus points"><input className="input" name="bonusPoints" inputMode="numeric" required /></Field>{productField}<div className="hidden sm:block" />{dates}
        </ApiForm>
      </Section>
      <Section title="Birthday gift" note="Added once a year on the birthday, for customers who gave it in their profile.">
        <ApiForm action="/api/campaigns" submit="Start birthday gift" done="Birthday gift saved" reset extra={{ type: "BIRTHDAY" }} className={grid}>
          {name("Happy birthday")}<Field label="Gift points"><input className="input" name="bonusPoints" inputMode="numeric" required /></Field>{dates}
        </ApiForm>
      </Section>
      <Section title="Your campaigns">
        {!campaigns.length && <Empty>No campaigns yet.</Empty>}
        <ul className="divide-y divide-line">
          {campaigns.map((c) => (
            <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
              <div>
                <p><strong className="mr-2">{c.name}</strong>{c.endsAt < now ? <Badge>Ended</Badge> : !c.active ? <Badge>Paused</Badge> : c.startsAt > now ? <Badge tone="info">Scheduled</Badge> : <Badge tone="ok">Live</Badge>}</p>
                <p className="text-muted">{c.type === "MULTIPLIER" ? `${c.multiplierPct! / 100} times points` : `${fmtNum(c.bonusPoints!)} ${c.type === "BIRTHDAY" ? "birthday" : "bonus"} points`}{c.product && ` on ${c.product.name}`}, {fmtDate(c.startsAt)} to {fmtDate(c.endsAt)}. Given so far: {fmtNum(given.find((g) => g.campaignId === c.id)?._sum.points ?? 0)}</p>
              </div>
              {c.endsAt >= now && <ActionButton action={`/api/campaigns/${c.id}`} method="PATCH" body={{ active: !c.active }}>{c.active ? "Pause" : "Resume"}</ActionButton>}
            </li>
          ))}
        </ul>
      </Section>
    </>
  );
}
