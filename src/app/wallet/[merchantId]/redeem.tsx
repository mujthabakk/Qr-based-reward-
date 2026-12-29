"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/components/lang";
import { Field } from "@/components/ui";
import { api } from "@/lib/client";
import { fmtCode, fmtNum, fmtRupees, pointsToPaise } from "@/lib/format";

type Rate = { conversionPoints: number; conversionPaise: number };

export function RedeemForm({ merchantId, balance, min, rate }: { merchantId: string; balance: number; min: number; rate: Rate }) {
  const { t, tErr } = useT();
  const router = useRouter();
  const [points, setPoints] = useState(String(balance));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [upi, setUpi] = useState(false);
  const n = Number(points);
  const valid = Number.isInteger(n) && n >= min && n <= balance;
  return (
    <form className="mt-4 grid gap-4" onSubmit={async (e) => {
      e.preventDefault();
      const f = new FormData(e.currentTarget);
      setBusy(true);
      setError("");
      try {
        await (upi ? api("/api/wallet/upi", { merchantId, points: n, upiId: f.get("upiId") }) : api("/api/wallet/redeem", { merchantId, points: n, kind: f.get("kind") }));
        router.refresh();
      } catch (err) {
        setError(tErr(err));
      }
      setBusy(false);
    }}>
      <Field label={t("redeem_how_many")} help={t("redeem_min", { n: fmtNum(min) })}>
        <input className="input text-xl!" inputMode="numeric" value={points} onChange={(e) => setPoints(e.target.value.replace(/\D/g, ""))} />
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">{t("where")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {[false, true].map((k) => (
            <label key={String(k)} className="btn btn-plain has-checked:border-blue has-checked:bg-sky">
              <input type="radio" name="where" value={k ? "UPI" : "SHOP"} checked={upi === k} onChange={() => { setUpi(k); setError(""); }} className="accent-blue" />{t(k ? "UPI" : "at_shop")}
            </label>
          ))}
        </div>
      </fieldset>
      {upi ? (
        <Field label={t("upi_id")} help={t("upi_help")}>
          <input className="input" name="upiId" required maxLength={100} inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="name@okaxis" />
        </Field>
      ) : <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">{t("kind")}</legend>
        <div className="grid grid-cols-2 gap-2">
          {(["DISCOUNT", "CASHBACK"] as const).map((k, i) => (
            <label key={k} className="btn btn-plain has-checked:border-blue has-checked:bg-sky">
              <input type="radio" name="kind" value={k} defaultChecked={!i} className="accent-blue" />{t(k)}
            </label>
          ))}
        </div>
      </fieldset>}
      <p className="text-lg font-semibold" aria-live="polite">{valid ? t("redeem_get", { rs: fmtRupees(pointsToPaise(n, rate)) }) : "\u00a0"}</p>
      <p role="alert" className="text-bad empty:hidden">{error}</p>
      {upi && <p className="text-sm text-muted">{t("upi_note")}</p>}
      <button className="btn btn-primary text-lg" disabled={busy || !valid}>{upi ? t("upi_send", { rs: valid ? fmtRupees(pointsToPaise(n, rate)) : "₹" }) : t("get_code")}</button>
    </form>
  );
}

/** Shows the shop's answer without the customer reloading the page. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const poll = setInterval(() => document.visibilityState === "visible" && router.refresh(), 8000);
    return () => clearInterval(poll);
  }, [router]);
  return null;
}

export function LiveCode({ code, points, valuePaise, expiresAt }: { code: string; points: number; valuePaise: number; expiresAt: string }) {
  const { t } = useT();
  const router = useRouter();
  const [left, setLeft] = useState<number>();

  useEffect(() => {
    const tick = () => setLeft(Math.max(0, Math.ceil((Date.parse(expiresAt) - Date.now()) / 1000)));
    tick();
    const clock = setInterval(tick, 1000);
    // Picks up the moment staff confirm the code.
    const poll = setInterval(() => document.visibilityState === "visible" && router.refresh(), 5000);
    return () => { clearInterval(clock); clearInterval(poll); };
  }, [expiresAt, router]);

  if (left === 0) {
    return (
      <div className="grid gap-3">
        <p role="status">{t("code_timed_out")}</p>
        <button className="btn btn-primary" onClick={() => router.refresh()}>{t("new_code")}</button>
      </div>
    );
  }
  return (
    <div className="grid gap-2 text-center">
      <h2 className="text-lg">{t("show_code")}</h2>
      <p className="my-2 rounded-xl border-2 border-dashed border-blue bg-sky py-5 text-5xl font-extrabold tracking-widest text-navy">{fmtCode(code)}</p>
      <p className="text-lg font-semibold">{t("code_for", { n: fmtNum(points), rs: fmtRupees(valuePaise) })}</p>
      <p className="tabular-nums text-muted">{left === undefined ? "\u00a0" : t("code_expires", { t: `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}` })}</p>
      <p className="text-sm text-muted">{t("code_note")}</p>
    </div>
  );
}
