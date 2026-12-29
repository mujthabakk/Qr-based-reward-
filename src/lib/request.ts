import "server-only";
import { headers } from "next/headers";
import { env } from "./env";
import { DEVICE_COOKIE } from "./constants";
import { cookies } from "next/headers";

export type Device = { ip: string; userAgent: string; deviceId: string };

/** Each trusted proxy appends the address it saw, so the client is N entries from the right. Anything further left is forgeable. */
export async function device(): Promise<Device> {
  const h = await headers();
  const chain = (h.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const ip = chain.at(-env().TRUSTED_PROXY_HOPS) ?? chain[0] ?? "unknown";
  return {
    ip,
    userAgent: (h.get("user-agent") ?? "").slice(0, 300),
    deviceId: (await cookies()).get(DEVICE_COOKIE)?.value ?? `ip:${ip}`,
  };
}
