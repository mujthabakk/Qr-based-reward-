import "server-only";
import { createCipheriv, createDecipheriv, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "./env";

const NONCE_BYTES = 12;
const MAC_BYTES = 12;
const TOKEN = /^[A-Za-z0-9_-]{32}$/;

const qrMac = (nonce: string) =>
  createHmac("sha256", env().QR_SIGNING_SECRET).update(`qr:v1:${nonce}`).digest().subarray(0, MAC_BYTES).toString("base64url");

export const newNonce = () => randomBytes(NONCE_BYTES).toString("base64url");

/** 32 URL-safe characters: 96-bit random nonce + 96-bit HMAC. Short on purpose, to keep small stickers scannable. */
export const signQr = (nonce: string) => nonce + qrMac(nonce);

/** Returns the nonce when the signature is genuine, without touching the database. */
export function verifyQr(token: string): string | null {
  if (!TOKEN.test(token)) return null;
  const nonce = token.slice(0, 16);
  return safeEqual(token.slice(16), qrMac(nonce)) ? nonce : null;
}

export const qrUrl = (nonce: string) => `${env().NEXT_PUBLIC_APP_URL}/s/${signQr(nonce)}`;

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/** Keyed hash for values that are looked up or compared but never read back. */
export const keyedHash = (purpose: string, value: string) =>
  createHmac("sha256", env().NEXTAUTH_SECRET).update(`${purpose}:${value}`).digest("hex");

const sealKey = () => createHmac("sha256", env().NEXTAUTH_SECRET).update("seal:v1").digest();

/** Encrypts a value that must be read back later. Changing NEXTAUTH_SECRET makes sealed values unreadable. */
export function seal(value: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", sealKey(), iv);
  const data = Buffer.concat([c.update(value, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), data]).toString("base64url");
}

/** null when the value was altered or sealed with another secret. */
export function unseal(sealed: string): string | null {
  try {
    const b = Buffer.from(sealed, "base64url");
    const d = createDecipheriv("aes-256-gcm", sealKey(), b.subarray(0, 12), { authTagLength: 16 });
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
  } catch {
    return null;
  }
}

export const randomToken = () => randomBytes(32).toString("base64url");
export const newOtp = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

// No 0/O, 1/I/L: the code is read aloud across a shop counter.
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const newRedemptionCode = () =>
  Array.from({ length: 6 }, () => CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]).join("");
