import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CustomerShell } from "@/components/customer-shell";
import { db } from "@/lib/db";
import { fmtDate, fmtNum, fmtRupees, pointsToPaise } from "@/lib/format";
import { getT } from "@/lib/lang";
import { expireWallet, minRedeemPoints } from "@/lib/points";
import { pageCustomer } from "@/lib/session";
import { AutoRefresh, LiveCode, RedeemForm } from "./redeem";

export const metadata: Metadata = { title: "Wallet" };

export default async function WalletPage({ params }: { params: Promise<{ merchantId: string }> }) {
  const { merchantId } = await params;
  const customer = await pageCustomer(`/wallet/${merchantId}`);
  const { t } = await getT();
  const key = { customerId_merchantId: { customerId: customer.id, merchantId } };
  const found = await db.wallet.findUnique({ where: key, select: { id: true } });
  if (!found) notFound();
  await expireWallet(found.id);
  const [wallet, entries, latest, expiring, upi] = await Promise.all([
    db.wallet.findUniqueOrThrow({ where: key, include: { merchant: true } }),
    db.pointsEntry.findMany({ where: { walletId: found.id }, orderBy: { createdAt: "desc" }, take: 100 }),
    db.redemption.findFirst({ where: { walletId: found.id, kind: { not: "UPI" } }, orderBy: { createdAt: "desc" } }),
    db.pointsEntry.findFirst({ where: { walletId: found.id, remaining: { gt: 0 }, expiresAt: { not: null } }, orderBy: { expiresAt: "asc" } }),
    db.redemption.findMany({ where: { walletId: found.id, kind: "UPI" }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);
  const m = wallet.merchant;
  const min = await minRedeemPoints(db, customer.id, m);
  const live = latest?.status === "PENDING" && latest.expiresAt > new Date();
  const justDone = latest?.status === "COMPLETED" && Date.now() - latest.completedAt!.getTime() < 10 * 60_000;
  const label = (e: (typeof entries)[number]) =>
    e.type === "EXPIRE" ? t("h_expired") : e.type === "REFUND" ? t("h_refund") : e.type === "REDEEM" ? t(e.label === "upi" ? "h_upi" : e.label === "cashback" ? "h_cashback" : "h_discount") : e.label;

  return (
    <CustomerShell nav>
      <Link href="/wallet" className="link">{t("back")}</Link>
      <section className="mt-4 rounded-xl bg-navy-2 p-6 text-white">
        <h1 className="text-xl">{m.name}</h1>
        <p className="mt-5 text-6xl font-extrabold leading-none">{fmtNum(wallet.balance)}</p>
        <p className="mt-2 text-lg">{t("points")} · {t("worth", { rs: fmtRupees(pointsToPaise(wallet.balance, m)) })}</p>
        {expiring && <p className="mt-3 text-sm text-[#c3d4f5]">{t("expires_on", { n: fmtNum(expiring.remaining), date: fmtDate(expiring.expiresAt!) })}</p>}
      </section>

      <section className="card mt-4 p-6">
        {live ? (
          <LiveCode key={latest.id} code={latest.code} points={latest.points} valuePaise={latest.valuePaise} expiresAt={latest.expiresAt.toISOString()} />
        ) : (
          <>
            <h2 className="text-xl">{t("redeem")}</h2>
            {justDone && <p role="status" className="mt-2 font-semibold text-ok">{t("code_done", { n: fmtNum(latest.points) })}</p>}
            {wallet.balance >= min ? (
              <RedeemForm merchantId={merchantId} balance={wallet.balance} min={min} rate={{ conversionPoints: m.conversionPoints, conversionPaise: m.conversionPaise }} />
            ) : (
              <>
                <p className="mt-2">{t("redeem_more", { n: fmtNum(min - wallet.balance) })}</p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-sky"><div className="h-full rounded-full bg-blue" style={{ width: `${(wallet.balance / min) * 100}%` }} /></div>
              </>
            )}
          </>
        )}
      </section>

      {upi.length > 0 && (
        <section className="card mt-4 p-6">
          <h2 className="text-xl">{t("upi_title")}</h2>
          {upi.some((r) => r.status === "REQUESTED") && <AutoRefresh />}
          <ul className="mt-2 divide-y divide-line">
            {upi.map((r) => (
              <li key={r.id} className="py-3">
                <p className="flex flex-wrap items-baseline justify-between gap-x-4"><span className="text-lg font-bold">{fmtRupees(r.valuePaise)}</span><span className="min-w-0 break-all text-muted">{r.upiId}</span></p>
                <p className={r.status === "COMPLETED" ? "font-semibold text-ok" : r.status === "REJECTED" ? "text-bad" : "text-muted"}>
                  {r.status === "COMPLETED" ? t("upi_paid", { date: fmtDate(r.completedAt!) }) : r.status === "REJECTED" ? t("upi_rejected", { n: fmtNum(r.points) }) : t(r.payoutStatus ? "upi_sending" : "upi_wait")}
                </p>
                {r.note && <p className="break-words text-sm text-muted">{r.status === "COMPLETED" ? t("upi_ref", { ref: r.note }) : r.note}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-xl">{t("history")}</h2>
        {!entries.length && <p className="mt-2 text-muted">{t("no_history")}</p>}
        <ul className="mt-2 divide-y divide-line">
          {entries.map((e) => (
            <li key={e.id} className="flex items-baseline justify-between gap-4 py-3">
              <span className="min-w-0"><span className="block font-semibold">{label(e)}</span><span className="text-sm text-muted">{fmtDate(e.createdAt)}</span></span>
              <span className={`shrink-0 text-lg font-bold tabular-nums ${e.points > 0 ? "text-ok" : ""}`}>{e.points > 0 ? "+" : "−"}{fmtNum(Math.abs(e.points))}</span>
            </li>
          ))}
        </ul>
      </section>
    </CustomerShell>
  );
}
