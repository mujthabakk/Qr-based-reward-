import QRCode from "qrcode";
import type { Customer, Merchant, Redemption } from "@/generated/prisma/client";
import { ApiForm } from "@/components/forms";
import { Field } from "@/components/ui";
import { fmtDateTime, fmtNum, fmtRupees } from "@/lib/format";
import { upiLink } from "@/lib/upi";

type Props = { r: Redemption & { merchant: Merchant; wallet: { customer: Customer } }; action: string; showShop?: boolean; children?: React.ReactNode };

/** One UPI request: a ready-to-scan payment QR, and the two possible answers. */
export async function PayoutCard({ r, action, showShop, children }: Props) {
  const c = r.wallet.customer;
  const link = upiLink({ upiId: r.upiId!, name: c.name ?? "Customer", valuePaise: r.valuePaise, note: `${r.merchant.name} ${r.code}`.slice(0, 50) });
  const qr = await QRCode.toDataURL(link, { margin: 2, width: 360 });
  return (
    <li className="grid gap-5 rounded-xl border border-line p-4 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <div className="grid content-start justify-items-center gap-2 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt={`QR code to pay ${r.upiId}`} width={176} height={176} />
        <span className="text-sm text-muted">Scan with GPay, PhonePe or Paytm</span>
        <a className="btn btn-plain btn-sm sm:hidden" href={link}>Open UPI app</a>
      </div>
      <div className="grid min-w-0 content-start gap-4">
        <div>
          <p className="text-3xl font-bold">{fmtRupees(r.valuePaise)}</p>
          <p className="break-all text-lg font-semibold">{r.upiId}</p>
          <p className="text-sm text-muted">{showShop && `${r.merchant.name}. `}{c.name ? `${c.name}, ` : ""}{c.phone}. {fmtNum(r.points)} points, asked on {fmtDateTime(r.createdAt)}</p>
        </div>
        {children}
        <ApiForm action={action} method="PATCH" extra={{ action: "paid" }} submit={`I have sent ${fmtRupees(r.valuePaise)}`}>
          <Field label="UPI reference number (optional)" help="Your UPI app shows it after paying. The customer will see it"><input className="input" name="reference" maxLength={40} autoComplete="off" /></Field>
        </ApiForm>
        <details>
          <summary className="link cursor-pointer">Cannot pay this</summary>
          <div className="mt-3"><ApiForm action={action} method="PATCH" extra={{ action: "reject" }} submit="Refuse and return points">
            <Field label="Reason" help="The customer sees this"><input className="input" name="reason" required maxLength={200} placeholder="The UPI ID did not work" /></Field>
          </ApiForm></div>
        </details>
      </div>
    </li>
  );
}
