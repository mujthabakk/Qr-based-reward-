import QRCode from "qrcode";
import type { Customer, Merchant, Redemption } from "@/generated/prisma/client";
import { ActionButton, ApiForm } from "@/components/forms";
import { Badge, Field } from "@/components/ui";
import { fmtDateTime, fmtNum, fmtRupees } from "@/lib/format";
import { upiLink } from "@/lib/upi";

type Props = { r: Redemption & { merchant: Merchant; wallet: { customer: Customer } }; action: string; showShop?: boolean; /** Offer to pay through RazorpayX */ auto?: boolean; children?: React.ReactNode };

const STATUS: Record<string, string> = { sending: "Sending", queued: "Waiting for money in your RazorpayX account", pending: "Waiting for approval in RazorpayX", processing: "The bank is processing it" };

/** One UPI request: a ready-to-scan payment QR, and the two possible answers. */
export async function PayoutCard({ r, action, showShop, auto, children }: Props) {
  const c = r.wallet.customer;
  const link = upiLink({ upiId: r.upiId!, name: c.name ?? "Customer", valuePaise: r.valuePaise, note: `${r.merchant.name} ${r.code}`.slice(0, 50) });
  const qr = await QRCode.toDataURL(link, { margin: 2, width: 480 });
  const byHand = (
    <ApiForm action={action} method="PATCH" extra={{ action: "paid" }} submit={`I have sent ${fmtRupees(r.valuePaise)}`}>
          <Field label="UPI reference number (optional)" help="Your UPI app shows it after paying. The customer will see it"><input className="input" name="reference" maxLength={40} autoComplete="off" /></Field>
        </ApiForm>
  );
  return (
    <li className="grid gap-5 rounded-xl border border-line p-4 sm:grid-cols-[14rem_minmax(0,1fr)]">
      <div className="grid content-start justify-items-center gap-2 text-center">
        <p className="text-lg font-bold">Scan and pay {fmtRupees(r.valuePaise)}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qr} alt={`QR code to pay ${r.upiId}`} width={224} height={224} />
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
        {r.payoutError && <p className="text-bad">The last try did not go through: {r.payoutError}</p>}
        {r.payoutStatus ? (
          <div className="grid justify-items-start gap-3">
            <Badge tone="info">{STATUS[r.payoutStatus] ?? "RazorpayX is sending it"}</Badge>
            <ActionButton action={`${action}/send`}>Check again</ActionButton>
          </div>
        ) : (
          <>
            {auto && <ActionButton action={`${action}/send`} className="btn btn-primary" confirm={`Send ${fmtRupees(r.valuePaise)} to ${r.upiId}?`}>Accept and send {fmtRupees(r.valuePaise)}</ActionButton>}
            {auto ? <details><summary className="link cursor-pointer">Pay by hand instead</summary><div className="mt-3">{byHand}</div></details> : byHand}
        <details>
          <summary className="link cursor-pointer">Cannot pay this</summary>
          <div className="mt-3"><ApiForm action={action} method="PATCH" extra={{ action: "reject" }} submit="Refuse and return points">
            <Field label="Reason" help="The customer sees this"><input className="input" name="reason" required maxLength={200} placeholder="The UPI ID did not work" /></Field>
          </ApiForm></div>
        </details>
          </>
        )}
      </div>
    </li>
  );
}
