import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { CUSTOMER_COOKIE, USER_COOKIE } from "./constants";
import { keyedHash, randomToken } from "./crypto";
import { db } from "./db";
import { env } from "./env";
import { AppError } from "./errors";
import { addDays } from "./time";

const DAYS = { customer: 90, user: 14 };

const cookieOptions = (expires: Date) =>
  ({ httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" && !env().NEXT_PUBLIC_APP_URL.startsWith("http://"), path: "/", expires }) as const;

async function start(kind: "customer" | "user", id: string) {
  const token = randomToken();
  const expiresAt = addDays(new Date(), DAYS[kind]);
  await db.session.create({
    data: { tokenHash: keyedHash("session", token), expiresAt, ...(kind === "customer" ? { customerId: id } : { userId: id }) },
  });
  (await cookies()).set(kind === "customer" ? CUSTOMER_COOKIE : USER_COOKIE, token, cookieOptions(expiresAt));
}

export const startCustomerSession = (id: string) => start("customer", id);
export const startUserSession = (id: string) => start("user", id);

export async function endSession(kind: "customer" | "user") {
  const jar = await cookies();
  const name = kind === "customer" ? CUSTOMER_COOKIE : USER_COOKIE;
  const token = jar.get(name)?.value;
  if (token) await db.session.deleteMany({ where: { tokenHash: keyedHash("session", token) } });
  jar.delete(name);
}

export const getCustomer = cache(async () => {
  const token = (await cookies()).get(CUSTOMER_COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({ where: { tokenHash: keyedHash("session", token) }, include: { customer: true } });
  return s && s.expiresAt > new Date() ? s.customer : null;
});

export const getUser = cache(async () => {
  const token = (await cookies()).get(USER_COOKIE)?.value;
  if (!token) return null;
  const s = await db.session.findUnique({
    where: { tokenHash: keyedHash("session", token) },
    include: { user: { include: { merchant: true } } },
  });
  return s && s.expiresAt > new Date() && s.user?.active ? s.user : null;
});

type User = NonNullable<Awaited<ReturnType<typeof getUser>>>;
type Member = User & { merchantId: string; merchant: NonNullable<User["merchant"]> };

const isMember = (u: User | null): u is Member => !!u?.merchant && (u.role === "OWNER" || u.role === "STAFF");

// ---- For pages: redirect when not allowed ----

export async function pageCustomer(next: string) {
  return (await getCustomer()) ?? redirect(`/login?next=${encodeURIComponent(next)}`);
}

export async function pageMember() {
  const u = await getUser();
  if (u?.role === "SUPER_ADMIN") redirect("/admin");
  if (!isMember(u)) redirect("/merchant/login");
  return u;
}

export async function pageOwner() {
  const u = await pageMember();
  if (u.role !== "OWNER") redirect("/dashboard/redeem");
  return u;
}

export async function pageAdmin() {
  const u = await getUser();
  if (u?.role !== "SUPER_ADMIN") redirect("/merchant/login");
  return u;
}

// ---- For API routes: throw when not allowed ----

const denied = () => new AppError("unauthorized", "Please log in again.", 401);

export async function apiCustomer() {
  const c = await getCustomer();
  if (!c) throw denied();
  return c;
}

export async function apiMember() {
  const u = await getUser();
  if (!isMember(u)) throw denied();
  if (u.merchant.status === "BLOCKED") throw new AppError("merchant_blocked", "This account is blocked. Contact ScanKitti support.", 403);
  return u;
}

export async function apiOwner() {
  const u = await apiMember();
  if (u.role !== "OWNER") throw new AppError("forbidden", "Only the owner can do this.", 403);
  return u;
}

export async function apiAdmin() {
  const u = await getUser();
  if (u?.role !== "SUPER_ADMIN") throw denied();
  return u;
}
