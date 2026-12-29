import "server-only";
import { db } from "./db";
import { env, isSet } from "./env";

type Channel = "whatsapp" | "email";

async function log(channel: Channel, template: string, recipient: string, status: string, error?: string) {
  await db.notificationLog.create({ data: { channel, template, recipient, status, error: error?.slice(0, 500) } });
}

/** Sends an approved WhatsApp template. Returns false, and records why, instead of throwing. */
async function whatsapp(template: string, phone: string, params: string[], button?: string): Promise<boolean> {
  const e = env();
  if (!isSet(e.WHATSAPP_ACCESS_TOKEN) || !isSet(e.WHATSAPP_PHONE_NUMBER_ID)) {
    await log("whatsapp", template, phone, "skipped", "WhatsApp keys are not configured");
    return false;
  }
  const components: object[] = [{ type: "body", parameters: params.map((text) => ({ type: "text", text })) }];
  if (button) components.push({ type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: button }] });
  try {
    const res = await fetch(`https://graph.facebook.com/v23.0/${e.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${e.WHATSAPP_ACCESS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        messaging_product: "whatsapp", to: phone.slice(1), type: "template",
        template: { name: template, language: { code: e.WHATSAPP_TEMPLATE_LANG }, components },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    await log("whatsapp", template, phone, "sent");
    return true;
  } catch (err) {
    await log("whatsapp", template, phone, "failed", String(err));
    return false;
  }
}

async function email(template: string, to: string, subject: string, text: string): Promise<boolean> {
  const e = env();
  if (!isSet(e.RESEND_API_KEY)) {
    await log("email", template, to, "skipped", "Email key is not configured");
    if (process.env.NODE_ENV !== "production") console.info(`[email to ${to}] ${subject}\n${text}`);
    return false;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${e.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: e.EMAIL_FROM, to, subject, text }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    await log("email", template, to, "sent");
    return true;
  } catch (err) {
    await log("email", template, to, "failed", String(err));
    return false;
  }
}

export const sendOtp = (phone: string, code: string) => whatsapp(env().WHATSAPP_OTP_TEMPLATE, phone, [code], code);

export const sendPointsCredited = (phone: string, merchant: string, points: number, balance: number) =>
  whatsapp(env().WHATSAPP_POINTS_TEMPLATE, phone, [String(points), merchant, String(balance)]);

export const sendBirthday = (phone: string, merchant: string, points: number) =>
  whatsapp(env().WHATSAPP_BIRTHDAY_TEMPLATE, phone, [merchant, String(points)]);

export const sendWelcome = (to: string, name: string) =>
  email("welcome", to, "Welcome to ScanKitti", `Hi ${name},\n\nYour ScanKitti account is ready. Add your first product and print your QR stickers here:\n${env().NEXT_PUBLIC_APP_URL}/dashboard\n\nScanKitti`);

export const sendPasswordReset = (to: string, link: string) =>
  email("password_reset", to, "Reset your ScanKitti password", `Open this link within 1 hour to choose a new password:\n${link}\n\nIf you did not ask for this, ignore this email.`);

export const sendPaymentReceipt = (to: string, plan: string, amount: string, until: string) =>
  email("payment", to, `ScanKitti ${plan} plan is active`, `We received your payment of ${amount}. Your ${plan} plan is active until ${until}.\n\nScanKitti`);
