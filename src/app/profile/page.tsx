import type { Metadata } from "next";
import Link from "next/link";
import { CustomerShell } from "@/components/customer-shell";
import { ActionButton, ApiForm } from "@/components/forms";
import { Field } from "@/components/ui";
import { getT } from "@/lib/lang";
import { pageCustomer } from "@/lib/session";

export const metadata: Metadata = { title: "Profile" };

export default async function Profile() {
  const c = await pageCustomer("/profile");
  const { t, lang } = await getT();
  const month = new Intl.DateTimeFormat(lang === "ml" ? "ml-IN" : "en-IN", { month: "long", timeZone: "UTC" });
  const locked = c.birthDay !== null;
  return (
    <CustomerShell nav>
      <Link href="/wallet" className="link">{t("back")}</Link>
      <h1 className="mt-4 text-3xl">{t("profile")}</h1>
      <p className="mb-6 text-muted">{c.phone}</p>
      <div className="card p-5">
        <ApiForm action="/api/profile" method="PATCH" submit={t("save")} done={t("saved")}>
          <Field label={t("name")}><input className="input" name="name" autoComplete="name" maxLength={80} defaultValue={c.name ?? ""} /></Field>
          <fieldset>
            <legend className="mb-1.5 text-sm font-semibold">{t("birthday")}</legend>
            <div className="flex gap-2">
              <select className="input w-28!" name="birthDay" aria-label={t("day")} disabled={locked} defaultValue={c.birthDay ?? ""}>
                <option value="">{t("day")}</option>
                {Array.from({ length: 31 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}
              </select>
              <select className="input" name="birthMonth" aria-label={t("month")} disabled={locked} defaultValue={c.birthMonth ?? ""}>
                <option value="">{t("month")}</option>
                {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{month.format(Date.UTC(2024, i, 1))}</option>)}
              </select>
            </div>
            <p className="mt-1.5 text-sm text-muted">{t("birthday_help")}</p>
          </fieldset>
        </ApiForm>
      </div>
      <div className="mt-6"><ActionButton action="/api/auth/logout" body={{ kind: "customer" }} goTo="/login" className="btn btn-plain">{t("logout")}</ActionButton></div>
    </CustomerShell>
  );
}
