import { Section, Table } from "@/components/ui";
import { db } from "@/lib/db";
import { fmtDateTime, fmtNum, fmtRupees, maskPhone } from "@/lib/format";
import { getT } from "@/lib/lang";
import { pageMember } from "@/lib/session";
import { Counter } from "./counter";

export default async function Redeem() {
  const user = await pageMember();
  const { t } = await getT();
  const recent = await db.redemption.findMany({
    where: { merchantId: user.merchantId, status: "COMPLETED", ...(user.role === "STAFF" && { staffId: user.id }) },
    include: { wallet: { include: { customer: true } }, staff: true }, orderBy: { completedAt: "desc" }, take: 20,
  });
  return (
    <>
      <h1 className="mb-6 text-2xl sm:text-3xl">{t("staff_title")}</h1>
      <div className="card mb-6 max-w-xl p-5 sm:p-6">{user.pinHash ? <Counter /> : <p>{t("e_pin_missing")}</p>}</div>
      {recent.length > 0 && (
        <Section title={user.role === "STAFF" ? "Your recent redemptions" : "Recent redemptions"}>
          <Table head={["When", "Customer", "Type", { label: "Points", right: true }, { label: "Value", right: true }, "Staff"]}>
            {recent.map((r) => (
              <tr key={r.id}><td className="whitespace-nowrap">{fmtDateTime(r.completedAt!)}</td><td>{r.wallet.customer.name ?? maskPhone(r.wallet.customer.phone)}</td><td>{t(r.kind)}</td><td className="text-right tabular-nums">{fmtNum(r.points)}</td><td className="text-right tabular-nums">{fmtRupees(r.valuePaise)}</td><td>{r.staff?.name}</td></tr>
            ))}
          </Table>
        </Section>
      )}
    </>
  );
}
