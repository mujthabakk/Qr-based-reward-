import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { qrUrl } from "@/lib/crypto";
import { db } from "@/lib/db";
import { fmtNum, fmtRupees } from "@/lib/format";
import { pageMember } from "@/lib/session";

export const metadata: Metadata = { title: "Purchase QR", robots: { index: false } };

/** Only the QR, large, to turn towards the customer. It sits outside the dashboard so no menu shows. */
export default async function ShowPurchaseQr({ params }: { params: Promise<{ id: string }> }) {
  const [{ id }, { merchantId, merchant }] = await Promise.all([params, pageMember()]);
  const q = await db.purchaseQr.findFirst({ where: { id, merchantId, active: true } });
  if (!q || merchant.status === "BLOCKED") notFound();
  const src = await QRCode.toDataURL(qrUrl(q.nonce), { margin: 2, width: 900, errorCorrectionLevel: "M" });
  return (
    <main className="grid min-h-dvh content-center justify-items-center gap-3 bg-white p-5 text-center text-navy">
      <h1 className="text-2xl">{merchant.name}</h1>
      <p className="text-4xl font-extrabold">Scan and get {fmtNum(q.points)} points</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="QR code to collect points" className="w-full max-w-[min(26rem,60vh)]" />
      <p className="text-lg">{q.name && `${q.name}. `}For a purchase of {fmtRupees(q.amountPaise)} or more</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        <Link className="btn btn-primary" href="/dashboard/purchase-qr">Done</Link>
        <a className="btn btn-plain" href={src} download={`scan-it-${q.amountPaise / 100}.png`}>Download QR</a>
      </div>
    </main>
  );
}
