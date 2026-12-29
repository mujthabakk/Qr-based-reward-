import type { Metadata } from "next";
import { ConsoleShell } from "@/components/console-shell";
import { db } from "@/lib/db";
import { pageAdmin } from "@/lib/session";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await pageAdmin();
  const demos = await db.demoRequest.count({ where: { handledAt: null } });
  return (
    <ConsoleShell home="/admin" who={user.email} items={[
      { href: "/admin", label: "Merchants" }, { href: "/admin/payments", label: "Payments" }, { href: "/admin/plans", label: "Plans" },
      { href: "/admin/demo", label: "Demo requests", count: demos }, { href: "/admin/logs", label: "Logs" },
    ]}>{children}</ConsoleShell>
  );
}
