"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/lang";
import { Field } from "@/components/ui";
import { api, ApiError } from "@/lib/client";

type Order = { orderId: string; amount: number; keyId: string; description: string; email: string; contact: string };
type RazorpayClass = new (options: object) => { open(): void };
declare global {
  interface Window { Razorpay?: RazorpayClass }
}

function loadCheckout() {
  return new Promise<RazorpayClass>((resolve, reject) => {
    if (window.Razorpay) return resolve(window.Razorpay);
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => (window.Razorpay ? resolve(window.Razorpay) : reject());
    s.onerror = () => reject(new ApiError("payment_failed", "Could not open the payment window. Check your internet and try again."));
    document.head.append(s);
  });
}

/** Opens Razorpay for an order made by `action`, then confirms it with the server. */
function useCheckout() {
  const { tErr } = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function pay(action: string, input: unknown) {
    setBusy(true);
    setMessage("");
    try {
      const Razorpay = await loadCheckout();
      const o = await api<Order>(action, input);
      new Razorpay({
        key: o.keyId, order_id: o.orderId, amount: o.amount, currency: "INR", name: "ScanKitti", description: o.description,
        prefill: { email: o.email, contact: o.contact }, theme: { color: "#1f6bff" },
        modal: { ondismiss: () => setBusy(false) },
        handler: async (response: unknown) => {
          try {
            await api("/api/billing/verify", response);
            router.refresh();
          } catch {
            // The webhook finishes the job even when this call is lost.
            setMessage("Payment received. This page will update in a few minutes.");
          }
          setBusy(false);
        },
      }).open();
    } catch (e) {
      setMessage(tErr(e));
      setBusy(false);
    }
  }
  return { pay, busy, message };
}

export function PayButton({ tier, label }: { tier: string; label: string }) {
  const { pay, busy, message } = useCheckout();
  return <span className="inline-grid justify-items-end gap-1"><button className="btn btn-primary btn-sm whitespace-nowrap" disabled={busy} onClick={() => pay("/api/billing/order", { tier })}>{label}</button><span role="status" className="text-sm text-bad empty:hidden">{message}</span></span>;
}

export function AddMoney() {
  const { pay, busy, message } = useCheckout();
  return (
    <form className="grid max-w-sm gap-3" onSubmit={(e) => { e.preventDefault(); pay("/api/balance/order", { rupees: new FormData(e.currentTarget).get("rupees") }); }}>
      <Field label="Amount (₹)" help="From ₹100 to ₹1,00,000"><input className="input text-xl!" name="rupees" inputMode="numeric" required defaultValue="1000" /></Field>
      <button className="btn btn-primary justify-self-start" disabled={busy}>Add money</button>
      <p role="status" className="text-bad empty:hidden">{message}</p>
    </form>
  );
}
