"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { COUNTRIES } from "@/lib/phone";
import { useT } from "./lang";
import { Field } from "./ui";

export function PhoneFields({ label }: { label: string }) {
  const { t } = useT();
  return (
    <div className="grid gap-1.5">
      <span className="text-sm font-semibold" id="phone-label">{label}</span>
      <div className="flex gap-2">
        <select name="dial" aria-label={t("country")} className="input w-28! shrink-0">
          {COUNTRIES.map((c) => <option key={c.dial} value={c.dial}>+{c.dial} {c.name}</option>)}
        </select>
        <input name="phone" type="tel" inputMode="tel" autoComplete="tel-national" aria-labelledby="phone-label" required className="input" />
      </div>
    </div>
  );
}

/** Stands in for the text message when no message is really sent. */
function DemoCode({ code, onUse }: { code: string; onUse: () => void }) {
  const { t } = useT();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} aria-labelledby="demo-title" className="m-auto w-[min(22rem,calc(100vw-2rem))] rounded-xl p-6 text-center text-ink backdrop:bg-navy/70">
      <h2 id="demo-title" className="text-xl">{t("demo_title")}</h2>
      <p className="my-4 rounded-xl border-2 border-dashed border-blue bg-sky py-4 text-4xl font-extrabold tracking-[0.15em] text-navy">{code}</p>
      <p className="mb-5 text-sm text-muted">{t("demo_note")}</p>
      <button type="button" autoFocus className="btn btn-primary w-full text-lg" onClick={() => { ref.current?.close(); onUse(); }}>{t("demo_use")}</button>
    </dialog>
  );
}

/** Phone number, then code. Calls onDone once the customer is logged in. */
export function OtpLogin({ onDone }: { onDone: () => Promise<void> | void }) {
  const { t, tErr } = useT();
  const [sent, setSent] = useState<{ phone: string; devCode?: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLInputElement>(null);

  const run = (work: (f: FormData) => Promise<void>) => async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await work(data);
    } catch (err) {
      setError(tErr(err));
    }
    setBusy(false);
  };

  const alert = <p role="alert" className="text-bad empty:hidden">{error}</p>;

  if (!sent) {
    return (
      <form className="grid gap-4" onSubmit={run(async (f) => setSent(await api("/api/auth/otp/request", Object.fromEntries(f))))}>
        <PhoneFields label={t("phone")} />
        {alert}
        <button className="btn btn-primary text-lg" disabled={busy}>{t("send_code")}</button>
        <p className="text-sm text-muted">{t("consent")} <Link className="link" href="/privacy">{t("privacy")}</Link>.</p>
      </form>
    );
  }
  return (
    <form className="grid gap-4" onSubmit={run(async (f) => {
      await api("/api/auth/otp/verify", { phone: sent.phone, code: f.get("code") });
      await onDone();
    })}>
      <p>{t("code_sent", { phone: sent.phone })}</p>
      {sent.devCode && <DemoCode code={sent.devCode} onUse={() => { if (input.current) { input.current.value = sent.devCode!; input.current.focus(); } }} />}
      {sent.devCode && <p className="rounded-lg bg-sky px-3 py-2 text-blue-dark">{t("dev_code", { code: sent.devCode })}</p>}
      <Field label={t("code_label")}>
        <input ref={input} name="code" autoFocus required inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} className="input text-center text-2xl! font-semibold tracking-[0.35em]" />
      </Field>
      {alert}
      <button className="btn btn-primary text-lg" disabled={busy}>{t("verify")}</button>
      <button type="button" className="btn btn-plain" onClick={() => { setSent(undefined); setError(""); }}>{t("change_number")}</button>
    </form>
  );
}
