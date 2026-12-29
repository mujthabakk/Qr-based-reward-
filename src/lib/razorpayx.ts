import "server-only";
import { db } from "./db";
import { env, isDemoOtp, isSet } from "./env";
import { AppError } from "./errors";
import { settleUpi } from "./points";
import { razorpayKeysSet } from "./razorpay";

/**
 * Sends UPI payouts through RazorpayX. The one thing this file must never do is pay twice, so:
 * - an attempt is written down before Razorpay is called, and only one caller can start it;
 * - every call for the same attempt carries the same idempotency key and body, so repeating it is harmless;
 * - a new attempt starts only after Razorpay has said the last one failed or never existed.
 */
export const payoutsReady = () => razorpayKeysSet() && isSet(env().RAZORPAYX_ACCOUNT_NUMBER);

type Payout = {
  id: string; status: string; amount: number; utr: string | null; reference_id: string | null;
  notes?: Record<string, string> | []; status_details?: { description?: string | null } | null; failure_reason?: string | null;
};

const TIMEOUT_MS = 15_000;
/** Longer than any call above can last, so a repeat never overlaps the original. */
const RETRY_AFTER_MS = 60_000;
const FAILED = ["failed", "reversed", "rejected", "cancelled"];

/** `refused`: Razorpay answered and said no. Otherwise nobody knows whether the request went through. */
class XError extends Error {
  constructor(message: string, public refused: boolean) { super(message); }
}

async function call<T>(path: string, payload?: object, key?: string): Promise<T> {
  const e = env();
  let res: Response;
  let data: unknown;
  try {
    res = await fetch(`https://api.razorpay.com/v1/${path}`, {
      method: payload ? "POST" : "GET",
      headers: {
        Authorization: "Basic " + Buffer.from(`${e.RAZORPAY_KEY_ID}:${e.RAZORPAY_KEY_SECRET}`).toString("base64"),
        "Content-Type": "application/json", ...(key && { "X-Payout-Idempotency": key }),
      },
      body: payload && JSON.stringify(payload), signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    data = await res.json();
  } catch (err) {
    throw new XError(String(err), false);
  }
  if (!res.ok) throw new XError((data as { error?: { description?: string } })?.error?.description ?? `Error ${res.status}`, res.status < 500 && res.status !== 408 && res.status !== 429);
  return data as T;
}

const findByReference = async (id: string, attempt: number) => {
  const q = new URLSearchParams({ account_number: env().RAZORPAYX_ACCOUNT_NUMBER!, reference_id: id, count: "100" });
  const { items } = await call<{ items: Payout[] }>(`payouts?${q}`);
  return items.find((p) => attemptOf(p) === attempt);
};
const attemptOf = (p: Payout) => Number((p.notes as Record<string, string> | undefined)?.attempt);

/** Records what Razorpay says about a payout. Answers about an older attempt are ignored. */
async function apply(p: Payout) {
  const r = p.reference_id ? await db.redemption.findUnique({ where: { id: p.reference_id } }) : null;
  if (!r || attemptOf(p) !== r.payoutAttempt || p.amount !== r.valuePaise) return;
  const mine = { id: r.id, payoutAttempt: r.payoutAttempt };
  if (p.status === "processed") {
    await db.redemption.updateMany({ where: mine, data: { payoutId: p.id } });
    if (r.status === "REQUESTED") {
      await settleUpi({ userId: r.staffId!, viaRazorpayX: true }, r.id, "PAID", p.utr).catch((e) => {
        // The page and the webhook can both bring the news; one of them wins.
        if (!(e instanceof AppError && e.code === "already_settled")) throw e;
      });
    } else if (p.utr) await db.redemption.updateMany({ where: { ...mine, status: "COMPLETED", note: null }, data: { note: p.utr } });
  } else if (FAILED.includes(p.status)) {
    // The bank can return money after reporting success, which puts the request back in the queue.
    await db.redemption.updateMany({
      where: { ...mine, payoutStatus: { not: null }, status: { in: ["REQUESTED", "COMPLETED"] } },
      data: { status: "REQUESTED", completedAt: null, note: null, payoutId: p.id, payoutStatus: null, payoutError: p.status_details?.description || p.failure_reason || `RazorpayX: ${p.status}` },
    });
  } else await db.redemption.updateMany({ where: { ...mine, status: "REQUESTED", payoutStatus: { not: null } }, data: { payoutId: p.id, payoutStatus: p.status } });
}

/** Asks Razorpay instead of trusting the message, because webhooks can arrive late or out of order. */
export const syncPayout = async (payoutId: string) => apply(await call<Payout>(`payouts/${encodeURIComponent(payoutId)}`));

/** Accepts a request and sends the money, or finds out what happened to one already sent. */
export async function sendPayout(id: string, userId: string) {
  if (!payoutsReady()) throw new AppError("payouts_off", "RazorpayX is not set up yet.", 503);
  if (isDemoOtp() && !env().RAZORPAY_KEY_ID!.startsWith("rzp_test_")) {
    throw new AppError("demo_login_on", "Real money cannot be sent while demo login is on, because anyone can log in as any customer.", 403);
  }
  const now = new Date();
  const where = { id, kind: "UPI", status: "REQUESTED", fromBalance: true } as const;
  const started = await db.redemption.updateMany({
    where: { ...where, payoutStatus: null },
    data: { payoutStatus: "sending", payoutSentAt: now, payoutAttempt: { increment: 1 }, payoutId: null, payoutFundId: null, payoutError: null, staffId: userId },
  });
  const r = await db.redemption.findFirst({ where, include: { wallet: { include: { customer: true } } } });
  if (!r) throw new AppError("already_settled", "This request has already been answered. Refresh the page.", 409);

  try {
    if (r.payoutId) return await syncPayout(r.payoutId);
    if (!started.count) {
      const again = await db.redemption.updateMany({ where: { id, payoutStatus: "sending", payoutSentAt: { lt: new Date(now.getTime() - RETRY_AFTER_MS) } }, data: { payoutSentAt: now } });
      if (!again.count) throw new AppError("payout_busy", "This payment is being sent. Check again in a minute.", 409);
    }
    let fund = r.payoutFundId;
    if (!fund) {
      const name = r.wallet.customer.name?.replace(/[^A-Za-z ]/g, "").trim().slice(0, 50) ?? "";
      const contact = await call<{ id: string }>("contacts", { name: name.length >= 3 ? name : "Customer", type: "customer", reference_id: r.wallet.customerId });
      fund = (await call<{ id: string }>("fund_accounts", { contact_id: contact.id, account_type: "vpa", vpa: { address: r.upiId } })).id;
      // Saved first, so that a repeat sends exactly the same body.
      await db.redemption.update({ where: { id }, data: { payoutFundId: fund } });
    }
    await apply(await call<Payout>("payouts", {
      account_number: env().RAZORPAYX_ACCOUNT_NUMBER, fund_account_id: fund, amount: r.valuePaise, currency: "INR", mode: "UPI", purpose: "cashback",
      queue_if_low_balance: true, reference_id: r.id, narration: `Scan It ${r.code}`, notes: { attempt: String(r.payoutAttempt) },
    }, `${r.id}-${r.payoutAttempt}`));
  } catch (e) {
    if (!(e instanceof XError)) throw e;
    console.error("razorpayx", r.id, e.message);
    if (!e.refused) throw new AppError("payout_unknown", "RazorpayX did not answer, so the money may or may not have gone. Do not pay by hand. Check again in a minute.", 502);
    // Refused, but make sure an earlier call for this attempt did not get through before allowing another.
    const earlier = started.count ? undefined : await findByReference(r.id, r.payoutAttempt).catch(() => null);
    if (earlier) return apply(earlier);
    if (earlier === null) throw new AppError("payout_unknown", "Could not check this payment with RazorpayX. Do not pay by hand. Try again in a minute.", 502);
    await db.redemption.updateMany({ where: { id, payoutAttempt: r.payoutAttempt, status: "REQUESTED", payoutId: null }, data: { payoutStatus: null, payoutError: e.message.slice(0, 300) } });
    throw new AppError("payout_refused", `RazorpayX refused: ${e.message}`, 502);
  }
}

/** A daily look at anything still open, in case a webhook was missed. */
export async function syncOpenPayouts() {
  if (!payoutsReady()) return 0;
  const open = await db.redemption.findMany({ where: { status: "REQUESTED", payoutId: { not: null }, payoutStatus: { not: null } }, select: { payoutId: true }, take: 100 });
  for (const r of open) await syncPayout(r.payoutId!).catch((e) => console.error("razorpayx", r.payoutId, String(e)));
  return open.length;
}
