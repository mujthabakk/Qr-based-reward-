import type { Metadata } from "next";
import Link from "next/link";
import { CustomerShell } from "@/components/customer-shell";
import { verifyQr } from "@/lib/crypto";
import { db } from "@/lib/db";
import { fmtDateTime, fmtRupees } from "@/lib/format";
import { recordScan } from "@/lib/fraud";
import { getT } from "@/lib/lang";
import { stickerPoints } from "@/lib/points";
import { hit } from "@/lib/rate-limit";
import { device } from "@/lib/request";
import { getCustomer } from "@/lib/session";
import { Claim } from "./claim";

export const metadata: Metadata = { title: "Scan", robots: { index: false } };

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <CustomerShell>
      <div className="card grid gap-3 p-6"><h1 className="text-2xl">{title}</h1>{children}</div>
    </CustomerShell>
  );
}

export default async function ScanPage({ params }: { params: Promise<{ token: string }> }) {
  const [{ token }, { t }, d] = await Promise.all([params, getT(), device()]);
  if ((await hit(`scan:device:${d.deviceId}`, 600)) > 40 || (await hit(`scan:ip:${d.ip}`, 600)) > 300) {
    return <Message title={t("slow_title")}><p>{t("slow_body")}</p></Message>;
  }

  const nonce = verifyQr(token);
  const qr = nonce && (await db.qrCode.findUnique({ where: { nonce }, include: { merchant: true, product: { include: { category: true } } } }));
  const purchase = nonce && !qr && (await db.purchaseQr.findUnique({ where: { nonce }, include: { merchant: true } }));
  if (purchase && purchase.active) {
    if (purchase.merchant.status === "BLOCKED") return <Message title={t("unavailable_title")}><p>{t("unavailable_body")}</p></Message>;
    const over = t("buy_over", { rs: fmtRupees(purchase.amountPaise) });
    return (
      <CustomerShell>
        <Claim token={token} shop={purchase.merchant.name} from={purchase.merchant.name} product={purchase.name ?? over} note={purchase.name ? over : ""} phone={(await getCustomer())?.phone} points={purchase.points} />
      </CustomerShell>
    );
  }
  if (!qr || qr.status === "VOID") return <Message title={t("invalid_title")}><p>{t("invalid_body")}</p></Message>;

  const customer = await getCustomer();
  if (qr.status === "USED") {
    const mine = !!customer && customer.id === qr.customerId;
    if (!mine) await recordScan(qr, "ALREADY_USED", d, customer?.id);
    const date = fmtDateTime(qr.usedAt!);
    return (
      <Message title={t("used_title")}>
        <p>{t(mine ? "used_mine" : "used_body", { date })}</p>
        {mine
          ? <Link href={`/wallet/${qr.merchantId}`} className="btn btn-primary">{t("open_wallet")}</Link>
          : <p className="text-muted">{t("used_help", { serial: qr.serial })}</p>}
      </Message>
    );
  }
  if (qr.merchant.status === "BLOCKED") {
    await recordScan(qr, "REFUSED", d, customer?.id);
    return <Message title={t("unavailable_title")}><p>{t("unavailable_body")}</p></Message>;
  }

  await recordScan(qr, "OPENED", d, customer?.id);
  const { bonuses, total } = await stickerPoints(qr);
  return (
    <CustomerShell>
      <Claim
        token={token} shop={qr.merchant.name} from={t("scan_genuine", { shop: qr.merchant.name })} product={qr.product.name} phone={customer?.phone}
        points={total} note={bonuses.length ? t("scan_includes", { name: bonuses.map((b) => b.label).join(", ") }) : ""}
      />
    </CustomerShell>
  );
}
