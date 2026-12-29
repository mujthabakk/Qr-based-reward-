import type { Metadata } from "next";
import { ConsoleShell } from "@/components/console-shell";
import { Notice } from "@/components/ui";
import { db } from "@/lib/db";
import { isDemoOtp, paymentsOn } from "@/lib/env";
import { pageAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await pageAdmin();
  const [demos, payouts, kyc] = await Promise.all([
    db.demoRequest.count({ where: { handledAt: null } }),
    db.redemption.count({ where: { status: "REQUESTED", fromBalance: true } }),
    db.merchantKyc.count({ where: { status: "SUBMITTED" } }),
  ]);
  return (
    <ConsoleShell home="/admin" who={user.email} items={[
      { href: "/admin", label: "Merchants" }, 
      // A payout already taken from a balance must still be answered after payments are switched off.
      ...(paymentsOn() || payouts ? [{ href: "/admin/payouts", label: "Payouts", count: payouts }] : []),
      ...(paymentsOn() ? [{ href: "/admin/kyc", label: "KYC", count: kyc }, { href: "/admin/payments", label: "Payments" }] : []),
      { href: "/admin/plans", label: "Plans" },
      { href: "/admin/demo", label: "Demo requests", count: demos }, { href: "/admin/logs", label: "Logs" },
    ]}>
      {isDemoOtp() && <Notice tone="bad"><strong>Demo login is on.</strong> Anyone can log in as any phone number. Change OTP_PROVIDER before real customers use this site.</Notice>}
      {children}
    </ConsoleShell>
  );
}
