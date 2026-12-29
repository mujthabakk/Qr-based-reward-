import { MessageCircle } from "lucide-react";
import Link from "next/link";
import QRCode from "qrcode";
import { ApiForm } from "@/components/forms";
import { LangSwitch } from "@/components/lang";
import { Field, Logo } from "@/components/ui";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { fmtNum, fmtRupees } from "@/lib/format";
import { getLang } from "@/lib/lang";
import { landing } from "@/lib/landing";

/** The home page address as a QR, drawn as one SVG path. */
function QrArt({ url }: { url: string }) {
  const { modules: m } = QRCode.create(url, { errorCorrectionLevel: "M" });
  let d = "";
  for (let r = 0; r < m.size; r++) for (let c = 0; c < m.size; c++) if (m.data[r * m.size + c]) d += `M${c} ${r}h1v1h-1z`;
  return <svg viewBox={`0 0 ${m.size} ${m.size}`} className="w-full" shapeRendering="crispEdges" role="img" aria-label="QR code"><path d={d} fill="#071a3d" /></svg>;
}

export default async function Home() {
  const lang = await getLang();
  const c = landing[lang];
  const plans = await db.plan.findMany({ orderBy: { pricePaise: "asc" } });
  const wa = env().CONTACT_WHATSAPP?.replace(/\D/g, "");
  const cap = (n: number | null) => (n === null ? c.unlimited : fmtNum(n));
  const wrap = "mx-auto max-w-6xl px-4 sm:px-6";
  return (
    <>
      <div className="bg-navy text-white">
        <header className={`${wrap} flex flex-wrap items-center justify-between gap-3 py-4`}>
          <Logo dark />
          <nav className="order-3 flex w-full gap-5 text-[#d5e0f5] md:order-none md:w-auto">
            {["how", "pricing", "faq"].map((id, i) => <a key={id} href={`#${id}`} className="py-2 hover:text-white">{c.nav[i]}</a>)}
            <Link href="/wallet" className="py-2 hover:text-white">{c.wallet}</Link>
          </nav>
          <div className="flex gap-2"><LangSwitch dark /><Link href="/merchant/login" className="btn btn-sm border border-white/35 hover:bg-white/10">{c.login}</Link></div>
        </header>
        <section className={`${wrap} grid items-center gap-12 pb-20 pt-10 md:grid-cols-[1.15fr_1fr] md:pb-28 md:pt-16`}>
          <div>
            <h1 className="text-5xl font-extrabold leading-[1.15]! sm:text-6xl lg:text-7xl"><span className="block">{lang === "ml" ? "Scan ചെയ്യൂ," : "Scan and"}</span><span className="block text-[#7fabff]">{lang === "ml" ? "Points നേടൂ" : "earn points"}</span></h1>
            <p className="mt-6 max-w-xl text-xl text-[#d5e0f5]">{c.lead}</p>
            <div className="mt-8 flex flex-wrap gap-3"><Link href="/merchant/register" className="btn btn-primary px-6 text-lg">{c.start}</Link><a href="#demo" className="btn border border-white/35 px-6 text-lg hover:bg-white/10">{c.see}</a></div>
          </div>
          <figure className="mx-auto w-full max-w-xs pb-8">
            <div className="relative rounded-2xl bg-white p-6 text-center text-navy">
              <p className="mb-4 text-lg font-bold">{c.slip}</p>
              <QrArt url={env().NEXT_PUBLIC_APP_URL} />
              <p className="mt-4 font-bold">{lang === "ml" ? "Scan ചെയ്യൂ, Points നേടൂ" : "Scan and earn points"}</p>
              <p className="stamp absolute -bottom-8 -right-2 rounded-xl border-4 border-white bg-blue px-4 py-2 text-2xl font-extrabold text-white sm:-right-8">{c.got}</p>
            </div>
            <figcaption className="mt-12 text-sm text-[#c3d4f5]">{c.slipNote}</figcaption>
          </figure>
        </section>
      </div>

      <main>
        <section id="how" className={`${wrap} scroll-mt-4 py-20`}>
          <h2 className="text-3xl sm:text-4xl">{c.howTitle}</h2>
          <ol className="mt-10 grid gap-10 md:grid-cols-3">
            {c.how.map(([h, p], i) => <li key={h} className="border-t-4 border-blue pt-5"><span className="text-5xl font-extrabold leading-none text-blue">{i + 1}</span><h3 className="mt-3 text-2xl">{h}</h3><p className="mt-2 text-lg text-muted">{p}</p></li>)}
          </ol>
        </section>

        <section className="bg-white py-20">
          <div className={`${wrap} grid gap-14 lg:grid-cols-2`}>
            <div><h2 className="text-3xl sm:text-4xl">{c.safeTitle}</h2><dl className="mt-8 grid gap-6">{c.safe.map(([h, p]) => <div key={h}><dt className="text-lg font-bold">{h}</dt><dd className="mt-0.5 text-muted">{p}</dd></div>)}</dl></div>
            <div><h2 className="text-3xl sm:text-4xl">{c.runTitle}</h2><ul className="mt-8 divide-y divide-line border-y border-line">{c.run.map((x) => <li key={x} className="py-4 text-lg">{x}</li>)}</ul></div>
          </div>
        </section>

        <section id="pricing" className={`${wrap} scroll-mt-4 py-20`}>
          <h2 className="text-3xl sm:text-4xl">{c.priceTitle}</h2><p className="mt-2 text-lg text-muted">{c.priceNote}</p>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {plans.map((p) => (
              <li key={p.tier} className="card flex flex-col p-6">
                <h3 className="text-xl">{p.name}</h3>
                <p className="mt-3"><span className="text-4xl font-extrabold">{p.pricePaise ? fmtRupees(p.pricePaise) : c.free}</span> <span className="text-muted">{p.pricePaise ? c.year : c.days.replace("{n}", String(p.durationDays))}</span></p>
                <ul className="mt-5 grid gap-1.5">{[[p.maxProducts, c.products], [p.maxQrPerMonth, c.qr], [p.maxCustomers, c.customers]].map(([n, l]) => <li key={String(l)}><strong>{cap(n as number | null)}</strong> {l}</li>)}</ul>
              </li>
            ))}
          </ul>
          <Link href="/merchant/register" className="btn btn-primary mt-8 px-6 text-lg">{c.choose}</Link>
        </section>

        <section id="faq" className="scroll-mt-4 bg-white py-20">
          <div className={wrap}><h2 className="text-3xl sm:text-4xl">{c.faqTitle}</h2>
            <div className="mt-8 max-w-3xl divide-y divide-line border-y border-line">{c.faq.map(([q, a]) => <details key={q} className="py-4"><summary className="text-lg font-semibold">{q}</summary><p className="mt-2 max-w-prose pl-5 text-muted">{a}</p></details>)}</div>
          </div>
        </section>

        <section id="demo" className={`${wrap} grid scroll-mt-4 gap-10 py-20 lg:grid-cols-2`}>
          <div>
            <h2 className="text-3xl sm:text-4xl">{c.demoTitle}</h2><p className="mt-3 text-lg text-muted">{c.demoNote}</p>
            {wa && <a className="btn btn-plain mt-6" href={`https://wa.me/${wa}`}><MessageCircle size={20} aria-hidden />{c.whatsapp}</a>}
          </div>
          <div className="card p-6">
            <ApiForm action="/api/demo" submit={c.f.send} done={c.f.sent} reset className="grid gap-4 sm:grid-cols-2">
              <Field label={c.f.name}><input className="input" name="name" autoComplete="name" required maxLength={80} /></Field>
              <Field label={c.f.phone}><input className="input" name="phone" type="tel" autoComplete="tel" required maxLength={20} /></Field>
              <Field label={c.f.business}><input className="input" name="business" autoComplete="organization" required maxLength={120} /></Field>
              <Field label={c.f.city}><input className="input" name="city" maxLength={60} /></Field>
              <div className="sm:col-span-2"><Field label={c.f.message}><textarea className="input" name="message" rows={3} maxLength={1000} /></Field></div>
            </ApiForm>
          </div>
        </section>
      </main>

      <footer className="bg-navy text-[#d5e0f5]"><div className={`${wrap} flex flex-wrap items-center justify-between gap-4 py-8`}><Logo dark /><Link href="/privacy" className="underline underline-offset-2">{c.privacy}</Link></div></footer>
      {wa && <a href={`https://wa.me/${wa}`} aria-label={c.whatsapp} className="fixed bottom-4 right-4 z-20 grid size-14 place-items-center rounded-full bg-[#0b7a4b] text-white shadow-lg"><MessageCircle aria-hidden /></a>}
    </>
  );
}
