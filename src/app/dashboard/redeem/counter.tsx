"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/lang";
import { Field } from "@/components/ui";
import { api } from "@/lib/client";
import { fmtNum, fmtRupees } from "@/lib/format";

type Found = { code: string; kind: "DISCOUNT" | "CASHBACK"; points: number; valuePaise: number; name: string | null; phone: string };
type Done = { valuePaise: number; balance: number };

/** Check the code, see what it is worth, then confirm with a PIN. */
export function Counter() {
  const { t, tErr } = useT();
  const router = useRouter();
  const [found, setFound] = useState<Found>();
  const [done, setDone] = useState<Done>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const run = (work: (f: FormData) => Promise<void>) => async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    setBusy(true);
    setError("");
    try {
      await work(new FormData(form));
    } catch (err) {
      setError(tErr(err));
      form.querySelector<HTMLInputElement>("input")?.select();
    }
    setBusy(false);
  };
  const reset = () => { setFound(undefined); setDone(undefined); setError(""); };
  const alert = <p role="alert" className="text-bad empty:hidden">{error}</p>;

  if (done) {
    return (
      <div className="grid gap-2" role="status">
        <p className="text-2xl font-bold text-ok">{t("staff_done", { rs: fmtRupees(done.valuePaise) })}</p>
        <p className="text-muted">{t("staff_left", { n: fmtNum(done.balance) })}</p>
        <button autoFocus className="btn btn-primary mt-3 justify-self-start" onClick={reset}>{t("staff_next")}</button>
      </div>
    );
  }
  if (found) {
    return (
      <form key="pin" className="grid gap-4" onSubmit={run(async (f) => {
        setDone(await api<Done>("/api/redeem/confirm", { code: found.code, pin: f.get("pin") }));
        router.refresh();
      })}>
        <div>
          <p className="text-3xl font-bold">{t("staff_give", { rs: fmtRupees(found.valuePaise), kind: t(found.kind) })}</p>
          <p className="mt-1 text-muted">{t("staff_deducts", { n: fmtNum(found.points), who: found.name ? `${found.name} (${found.phone})` : found.phone })}</p>
        </div>
        <Field label={t("staff_pin")}><input name="pin" type="password" inputMode="numeric" autoComplete="off" autoFocus required maxLength={6} className="input text-center text-2xl! tracking-[0.35em]" /></Field>
        {alert}
        <div className="flex flex-wrap gap-2"><button className="btn btn-primary" disabled={busy}>{t("staff_confirm")}</button><button type="button" className="btn btn-plain" onClick={reset}>{t("cancel")}</button></div>
      </form>
    );
  }
  return (
    <form key="code" className="grid gap-4" onSubmit={run(async (f) => setFound(await api<Found>("/api/redeem/lookup", { code: f.get("code") })))}>
      <Field label={t("staff_code")}><input name="code" autoFocus required autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={8} placeholder="ABC-234" className="input text-center text-3xl! font-bold uppercase tracking-widest" /></Field>
      {alert}
      <button className="btn btn-primary text-lg" disabled={busy}>{t("staff_check")}</button>
    </form>
  );
}
