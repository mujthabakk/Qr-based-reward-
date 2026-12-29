"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { useT } from "./lang";

type FormProps = {
  action: string; method?: "POST" | "PATCH"; submit: string; children: React.ReactNode;
  done?: string; goTo?: string; reset?: boolean; extra?: Record<string, unknown>; className?: string;
};

/** Sends its fields as JSON, shows the error or success text, then refreshes the page data. */
export function ApiForm({ action, method = "POST", submit, children, done, goTo, reset, extra, className = "grid gap-4" }: FormProps) {
  const router = useRouter();
  const { tErr } = useT();
  const [state, setState] = useState<{ busy?: boolean; error?: string; ok?: boolean }>({});
  return (
    <form
      className={className}
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setState({ busy: true });
        try {
          const res = await api<{ to?: string }>(action, { ...Object.fromEntries(new FormData(form)), ...extra }, method);
          const to = res.to ?? goTo;
          if (to) { router.push(to); router.refresh(); return; }
          if (reset) form.reset();
          setState({ ok: true });
          router.refresh();
        } catch (err) {
          setState({ error: tErr(err) });
        }
      }}
    >
      {children}
      <div className="col-span-full flex flex-wrap items-center gap-3">
        <button className="btn btn-primary" disabled={state.busy}>{submit}</button>
        <span aria-live="polite" className={state.error ? "text-bad" : "text-ok"}>{state.error ?? (state.ok ? done ?? "Saved" : "")}</span>
      </div>
    </form>
  );
}

type ActionProps = {
  action: string; method?: "POST" | "PATCH" | "DELETE"; body?: unknown; children: React.ReactNode;
  confirm?: string; goTo?: string; className?: string;
};

/** A button that calls the API. With `confirm`, the first press asks and the second acts. */
export function ActionButton({ action, method = "POST", body, children, confirm, goTo, className = "btn btn-plain btn-sm" }: ActionProps) {
  const router = useRouter();
  const { tErr } = useT();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    setBusy(true);
    setError("");
    try {
      await api(action, body, method);
      if (goTo) router.push(goTo);
      router.refresh();
    } catch (e) {
      setError(tErr(e));
    }
    setAsking(false);
    setBusy(false);
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      {asking ? (
        <>
          <span className="text-sm">{confirm}</span>
          <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={run}>Yes</button>
          <button type="button" className="btn btn-plain btn-sm" onClick={() => setAsking(false)}>No</button>
        </>
      ) : (
        <button type="button" className={className} disabled={busy} onClick={() => (confirm ? setAsking(true) : run())}>{children}</button>
      )}
      {error && <span role="alert" className="text-sm text-bad">{error}</span>}
    </span>
  );
}
