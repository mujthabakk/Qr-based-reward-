import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CustomerShell } from "@/components/customer-shell";
import { getT } from "@/lib/lang";
import { getCustomer } from "@/lib/session";
import { LoginForm } from "./form";

export const metadata: Metadata = { title: "Log in" };

/** Only paths on this site, so a crafted link cannot send people elsewhere after login. */
const safePath = (p?: string) => (p && /^\/[a-z]/i.test(p) && !p.includes("\\") ? p : "/wallet");

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safePath((await searchParams).next);
  if (await getCustomer()) redirect(next);
  const { t } = await getT();
  return (
    <CustomerShell>
      <h1 className="text-3xl">{t("login_title")}</h1>
      <p className="mb-6 mt-2 text-muted">{t("login_sub")}</p>
      <div className="card p-5"><LoginForm next={next} /></div>
    </CustomerShell>
  );
}
