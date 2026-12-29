import Link from "next/link";
import { MARK } from "@/lib/brand";

export function Logo({ dark = false, href = "/" }: { dark?: boolean; href?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2 whitespace-nowrap text-2xl font-extrabold tracking-tight ${dark ? "text-white" : "text-navy"}`}>
      <svg viewBox={`0 0 ${MARK.size} ${MARK.size}`} className="size-7 shrink-0" fill="currentColor" aria-hidden="true">
        {MARK.eyes.map(([x, y]) => <path key={`${x},${y}`} d={MARK.eye} transform={`translate(${x} ${y})`} fillRule="evenodd" />)}
        <circle cx="78" cy="78" r="23" className={dark ? "fill-[#7fabff]" : "fill-blue"} />
        <path d={MARK.tick} fill="none" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" className={dark ? "stroke-navy" : "stroke-white"} />
      </svg>
      <span>Scan <span className={dark ? "text-[#7fabff]" : "text-blue"}>It</span></span>
    </Link>
  );
}

export function PageHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl sm:text-3xl">{title}</h1>
      {children}
    </div>
  );
}

export function Section({ title, note, children }: { title: string; note?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="card mb-6 p-4 sm:p-6">
      <h2 className="text-lg">{title}</h2>
      {note && <p className="mt-1 max-w-prose text-sm text-muted">{note}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

export function Field({ label, help, children }: { label: string; help?: string; children: React.ReactNode }) {
  return (
    <label className="grid content-start gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      {children}
      {help && <span className="text-sm text-muted">{help}</span>}
    </label>
  );
}

const TONES = { ok: "bg-emerald-50 text-ok", bad: "bg-red-50 text-bad", info: "bg-sky text-blue-dark", mute: "bg-slate-100 text-muted" };

export function Badge({ tone = "mute", children }: { tone?: keyof typeof TONES; children: React.ReactNode }) {
  return <span className={`inline-block whitespace-nowrap rounded-md px-2 py-0.5 text-sm font-semibold ${TONES[tone]}`}>{children}</span>;
}

export function Notice({ tone = "info", children }: { tone?: "info" | "bad" | "ok"; children: React.ReactNode }) {
  return <div role="status" className={`mb-6 rounded-xl px-4 py-3 ${TONES[tone]}`}>{children}</div>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-lg bg-page px-4 py-8 text-center text-muted">{children}</p>;
}

/** Scrolls sideways on phones instead of squeezing the columns. */
export function Table({ head, children }: { head: (string | { label: string; right: true })[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Table">
      <table className="w-full text-left [&_td]:border-t [&_td]:border-line [&_td]:px-3 [&_td]:py-2.5 [&_th]:whitespace-nowrap [&_th]:px-3 [&_th]:pb-2 [&_th]:text-sm [&_th]:font-semibold [&_th]:text-muted">
        <thead><tr>{head.map((h, i) => typeof h === "string" ? <th key={i}>{h}</th> : <th key={i} className="text-right">{h.label}</th>)}</tr></thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Pager({ page, total, size, href }: { page: number; total: number; size: number; href: (p: number) => string }) {
  const pages = Math.ceil(total / size);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pages" className="mt-4 flex items-center gap-3">
      {page > 1 && <Link className="btn btn-plain btn-sm" href={href(page - 1)}>Previous</Link>}
      <span className="text-sm text-muted">Page {page} of {pages}</span>
      {page < pages && <Link className="btn btn-plain btn-sm" href={href(page + 1)}>Next</Link>}
    </nav>
  );
}
