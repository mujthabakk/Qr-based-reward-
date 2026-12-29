import type { Metadata } from "next";
import Link from "next/link";
import { ConsoleShell } from "@/components/console-shell";
import { Notice } from "@/components/ui";
import { db } from "@/lib/db";
import { paymentsOn } from "@/lib/env";
import { fmtDate } from "@/lib/format";
import { pageMember } from "@/lib/session";
import { DAY_MS } from "@/lib/time";

export const metadata: Metadata = { title: "Dashboard", robots: { index: false } };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await pageMember();
  const m = user.merchant;
  const owner = user.role === "OWNER";
  const alerts = owner ? await db.fraudAlert.count({ where: { merchantId: m.id, resolvedAt: null } }) : 0;
  const upi = owner ? await db.redemption.count({ where: { merchantId: m.id, status: "REQUESTED", fromBalance: false } }) : 0;
  // The billing page is left out of the menu on purpose; the Renew links below still open it.
  const service = m.kind === "SERVICE";
  const show = { href: "/dashboard/purchase-qr", label: "Purchase QR" };
  const items = service
    ? owner
      ? [
          { href: "/dashboard", label: "Overview" }, show, { href: "/dashboard/redeem", label: "Redeem" }, { href: "/dashboard/payouts", label: "UPI requests", count: upi }, { href: "/dashboard/reports", label: "Reports" },
          ...(paymentsOn() ? [{ href: "/dashboard/balance", label: "Reward balance" }] : []), { href: "/dashboard/customers", label: "Customers" }, { href: "/dashboard/alerts", label: "Alerts", count: alerts },
          { href: "/dashboard/staff", label: "Staff" }, ...(paymentsOn() ? [{ href: "/dashboard/kyc", label: "KYC and bank" }] : []), { href: "/dashboard/settings", label: "Settings" },
        ]
      : [{ href: "/dashboard/redeem", label: "Redeem" }, show]
    : owner
    ? [
        { href: "/dashboard", label: "Overview" }, { href: "/dashboard/redeem", label: "Redeem" }, { href: "/dashboard/payouts", label: "UPI requests", count: upi }, { href: "/dashboard/reports", label: "Reports" }, ...(paymentsOn() ? [{ href: "/dashboard/balance", label: "Reward balance" }] : []), { href: "/dashboard/products", label: "Products" },
        { href: "/dashboard/qr", label: "QR stickers" }, { href: "/dashboard/customers", label: "Customers" }, { href: "/dashboard/campaigns", label: "Campaigns" },
        { href: "/dashboard/alerts", label: "Alerts", count: alerts }, { href: "/dashboard/staff", label: "Staff" }, ...(paymentsOn() ? [{ href: "/dashboard/kyc", label: "KYC and bank" }] : []), { href: "/dashboard/settings", label: "Settings" },
      ]
    : [{ href: "/dashboard/redeem", label: "Redeem" }];
  const left = Math.ceil((m.planEndsAt.getTime() - Date.now()) / DAY_MS);
  return (
    <ConsoleShell items={items} home={owner ? "/dashboard" : "/dashboard/redeem"} who={`${m.name}, ${user.name}`} lang>
      {m.status === "BLOCKED" ? (
        <Notice tone="bad"><strong>This account is blocked.</strong> {m.blockedReason} Customers cannot scan or redeem. Contact Scan It support.</Notice>
      ) : (
        <>
          {owner && left <= 0 && <Notice tone="bad">Your plan ended on {fmtDate(m.planEndsAt)}. {service ? "Your QR codes still work, but you cannot make new ones." : "Printed stickers still work, but you cannot add products or make new QR codes."} <Link className="link" href="/dashboard/billing">Renew</Link></Notice>}
          {owner && left > 0 && left <= 7 && <Notice>Your plan ends on {fmtDate(m.planEndsAt)}. <Link className="link" href="/dashboard/billing">Renew</Link></Notice>}
          {children}
        </>
      )}
    </ConsoleShell>
  );
}
