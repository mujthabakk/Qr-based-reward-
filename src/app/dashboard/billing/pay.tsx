"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useT } from "@/components/lang";
import { api, ApiError } from "@/lib/client";

type Order = { orderId: string; amount: number; keyId: string; plan: string; email: string; contact: string };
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

export function PayButton({ tier, label }: { tier: string; label: string }) {
  const { tErr } = useT();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function pay() {
    setBusy(true);
    setMessage("");
    try {
      const Razorpay = await loadCheckout();
      const o = await api<Order>("/api/billing/order", { tier });
      new Razorpay({
        key: o.keyId, order_id: o.orderId, amount: o.amount, currency: "INR", name: "ScanKitti", description: `${o.plan} plan, 1 year`,
        prefill: { email: o.email, contact: o.contact }, theme: { color: "#1f6bff" },
        modal: { ondismiss: () => setBusy(false) },
        handler: async (response: unknown) => {
          try {
            await api("/api/billing/verify", response);
            router.refresh();
          } catch {
            // The webhook activates the plan even when this call is lost.
            setMessage("Payment received. Your plan will update in a few minutes.");
          }
          setBusy(false);
        },
      }).open();
    } catch (e) {
      setMessage(tErr(e));
      setBusy(false);
    }
  }
  return <span className="inline-grid justify-items-end gap-1"><button className="btn btn-primary btn-sm whitespace-nowrap" disabled={busy} onClick={pay}>{label}</button><span role="status" className="text-sm text-bad empty:hidden">{message}</span></span>;
}
