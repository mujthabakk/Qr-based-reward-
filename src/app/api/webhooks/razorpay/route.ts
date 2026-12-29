import { route } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { markPaid, webhookSignatureOk } from "@/lib/razorpay";
import { syncPayout } from "@/lib/razorpayx";

type Event = { event: string; payload?: { payment?: { entity?: { id: string; order_id?: string } }; payout?: { entity?: { id: string } } } };

/** Subscribe this URL to payment.captured, order.paid and payment.failed in the Razorpay dashboard, and to the payout events in RazorpayX. */
export const POST = route(async (req) => {
  const raw = await req.text();
  if (!webhookSignatureOk(raw, req.headers.get("x-razorpay-signature") ?? "")) throw new AppError("bad_signature", "Bad signature.", 401);
  const e = JSON.parse(raw) as Event;
  const payout = e.payload?.payout?.entity?.id;
  if (e.event.startsWith("payout.") && payout) return void (await syncPayout(payout));
  const p = e.payload?.payment?.entity;
  if (!p?.order_id) return;
  if (e.event === "payment.captured" || e.event === "order.paid") await markPaid(p.order_id, p.id);
  // A failed try can still be followed by a successful one on the same order.
  if (e.event === "payment.failed") await db.payment.updateMany({ where: { razorpayOrderId: p.order_id, status: "CREATED" }, data: { status: "FAILED" } });
}, { crossSite: true });
