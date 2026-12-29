import "server-only";
import { randomInt } from "node:crypto";
import { OTP_MINUTES } from "./constants";
import { keyedHash, newOtp, safeEqual } from "./crypto";
import { db } from "./db";
import { env, isDemoOtp, isDevOtp } from "./env";
import { AppError } from "./errors";
import { sendOtp } from "./notify";
import { limit } from "./rate-limit";
import type { Device } from "./request";

const MAX_ATTEMPTS = 5;
const DEMO_CODES = ["482913", "315760", "740286", "629154", "193547"];
const hash = (phone: string, code: string) => keyedHash("otp", `${phone}:${code}`);

/**
 * TODO before real customers can log in: set OTP_PROVIDER="whatsapp" and the WhatsApp keys (see README).
 * To use an SMS company instead, add its call next to sendOtp() below.
 *
 * Demo mode (OTP_PROVIDER="console") sends nothing: it shows the code on screen and in the terminal.
 * It is refused in production on purpose. Anyone could log in as any phone number.
 *
 * OTP_PROVIDER="demo" does the same on the live site, for presentations. It proves nothing about
 * who owns a number, so switch it off before real customers use the site.
 */
export async function requestOtp(phone: string, device: Device): Promise<{ devCode?: string }> {
  if (env().OTP_PROVIDER === "console" && !isDevOtp()) {
    throw new AppError("otp_unavailable", "Login codes cannot be sent right now.", 503);
  }
  // Presenters log in again and again with the same number and phone.
  const demo = isDemoOtp();
  await limit(`otp:phone:${phone}`, demo ? 30 : 3, 600);
  await limit(`otp:phone-day:${phone}`, demo ? 200 : 10, 86_400);
  await limit(`otp:device:${device.deviceId}`, demo ? 100 : 8, 3600);
  // Generous, because Indian mobile networks put many people behind one address.
  await limit(`otp:ip:${device.ip}`, 60, 3600);

  const code = demo ? DEMO_CODES[randomInt(DEMO_CODES.length)] : (isDevOtp() && env().DEV_OTP_CODE) || newOtp();
  await db.otpChallenge.create({ data: { phone, codeHash: hash(phone, code), expiresAt: new Date(Date.now() + OTP_MINUTES * 60_000) } });
  if (demo) return { devCode: code };
  if (isDevOtp()) {
    console.info(`[demo OTP, not sent] ${phone}: ${code}`);
    return { devCode: code };
  }
  if (!(await sendOtp(phone, code))) throw new AppError("otp_unavailable", "Could not send the code. Please try again.", 503);
  return {};
}

export async function verifyOtp(phone: string, code: string) {
  await limit(`otp:verify:${phone}`, isDemoOtp() ? 200 : 15, 3600);
  const c = await db.otpChallenge.findFirst({ where: { phone, consumedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } });
  if (!c) throw new AppError("otp_expired", "This code has expired. Request a new one.");
  // Spend the attempt before comparing, so parallel guesses cannot exceed the cap.
  const { count } = await db.otpChallenge.updateMany({
    where: { id: c.id, consumedAt: null, attempts: { lt: MAX_ATTEMPTS } }, data: { attempts: { increment: 1 } },
  });
  if (!count) throw new AppError("otp_expired", "Too many wrong codes. Request a new one.");
  if (!safeEqual(c.codeHash, hash(phone, code))) throw new AppError("otp_wrong", "That code is not correct.");
  const used = await db.otpChallenge.updateMany({ where: { id: c.id, consumedAt: null }, data: { consumedAt: new Date() } });
  if (!used.count) throw new AppError("otp_expired", "This code has already been used.");
  await db.customer.createMany({ data: { phone }, skipDuplicates: true });
  return db.customer.findUniqueOrThrow({ where: { phone } });
}
