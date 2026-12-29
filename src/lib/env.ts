import "server-only";
import { z } from "zod";

const secret = z.string().min(32, "must be at least 32 characters");

const schema = z.object({
  NEXT_PUBLIC_APP_URL: z.url().transform((u) => u.replace(/\/+$/, "")),
  QR_SIGNING_SECRET: secret,
  NEXTAUTH_SECRET: secret,
  CRON_SECRET: z.string().min(16),
  TRUSTED_PROXY_HOPS: z.coerce.number().int().min(1).default(1),
  OTP_PROVIDER: z.enum(["console", "whatsapp", "demo"]).default("console"),
  DEV_OTP_CODE: z.string().regex(/^\d{6}$/, "must be 6 digits").optional().or(z.literal("")),
  WHATSAPP_ACCESS_TOKEN: z.string().optional(),
  WHATSAPP_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_OTP_TEMPLATE: z.string().default("scankitti_otp"),
  WHATSAPP_POINTS_TEMPLATE: z.string().default("scankitti_points"),
  WHATSAPP_BIRTHDAY_TEMPLATE: z.string().default("scankitti_birthday"),
  WHATSAPP_TEMPLATE_LANG: z.string().default("en"),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("Scan It <noreply@example.com>"),
  ONLINE_PAYMENTS: z.enum(["on", "off"]).default("off"),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  RAZORPAYX_ACCOUNT_NUMBER: z.string().optional(),
  CONTACT_WHATSAPP: z.string().optional(),
});

type Env = z.infer<typeof schema>;
let cached: Env | undefined;

/** On Vercel, falls back to the project's live domain, so the first deploy works before its address is known. */
function withAppUrl(vars: NodeJS.ProcessEnv) {
  const live = vars.VERCEL_PROJECT_PRODUCTION_URL;
  const set = vars.NEXT_PUBLIC_APP_URL;
  return live && (!set || set.includes("localhost")) ? { ...vars, NEXT_PUBLIC_APP_URL: `https://${live}` } : vars;
}

/** Validated on first use rather than at import, so `next build` needs no secrets. */
export function env(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(withAppUrl(process.env));
  if (!parsed.success) {
    const problems = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment: ${problems}`);
  }
  const e = parsed.data;
  if (process.env.NODE_ENV === "production") {
    for (const key of ["QR_SIGNING_SECRET", "NEXTAUTH_SECRET", "CRON_SECRET"] as const) {
      if (e[key].startsWith("change-me")) throw new Error(`${key} still has its placeholder value`);
    }
  }
  return (cached = e);
}

/** True when a third-party key has been filled in. */
export const isSet = (v: string | undefined): v is string => !!v && v !== "placeholder";

/**
 * Razorpay checkout, the prepaid reward balance and its KYC. When off, they are hidden and refused,
 * and every UPI request goes to the shop, which pays it by scanning the customer's QR.
 */
export const paymentsOn = () => env().ONLINE_PAYMENTS === "on";

/** Shows login codes on screen to everyone, even on the live site. For presentations with sample data only. */
export const isDemoOtp = () => env().OTP_PROVIDER === "demo";

export const isDevOtp = () => env().OTP_PROVIDER === "console" && process.env.NODE_ENV !== "production";
