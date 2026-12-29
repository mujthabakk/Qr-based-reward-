import type { Metadata } from "next";
import Link from "next/link";
import { CustomerShell } from "@/components/customer-shell";
import { db } from "@/lib/db";
import { fmtNum, fmtRupees, maskPhone, pointsToPaise } from "@/lib/format";
import { getT } from "@/lib/lang";
import { expireWallet } from "@/lib/points";
import { pageCustomer } from "@/lib/session";

export const metadata: Metadata = { title: "Wallet" };

export default async function Wallets() {
  const customer = await pageCustomer("/wallet");
  const { t } = await getT();
  for (const w of await db.wallet.findMany({ where: { customerId: customer.id }, select: { id: true } })) await expireWallet(w.id);
  const wallets = await db.wallet.findMany({ where: { customerId: customer.id }, include: { merchant: true }, orderBy: { balance: "desc" } });
  return (
    <CustomerShell nav>
      <h1 className="text-3xl">{t("my_wallet")}</h1>
      <p className="mb-6 text-muted">{customer.name ?? maskPhone(customer.phone)}</p>
      {!wallets.length && (
        <div className="card p-6"><h2 className="text-xl">{t("no_wallets")}</h2><p className="mt-2 text-muted">{t("no_wallets_body")}</p></div>
      )}
      <ul className="grid gap-3">
        {wallets.map((w) => (
          <li key={w.id}>
            <Link href={`/wallet/${w.merchantId}`} className="card flex items-center justify-between gap-4 p-5 hover:border-blue">
              <span className="min-w-0">
                <span className="block truncate text-lg font-semibold">{w.merchant.name}</span>
                <span className="text-muted">{t("worth", { rs: fmtRupees(pointsToPaise(w.balance, w.merchant)) })}</span>
              </span>
              <span className="shrink-0 text-right"><span className="block text-3xl font-bold leading-tight">{fmtNum(w.balance)}</span><span className="text-sm text-muted">{t("points")}</span></span>
            </Link>
          </li>
        ))}
      </ul>
    </CustomerShell>
  );
}
