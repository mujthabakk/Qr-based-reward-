import { NextResponse, type NextRequest } from "next/server";
import { DEVICE_COOKIE } from "@/lib/constants";

/** Gives every browser a stable random ID, used for rate limits and fraud alerts. */
export function proxy(req: NextRequest) {
  if (req.cookies.has(DEVICE_COOKIE)) return NextResponse.next();
  const id = crypto.randomUUID();
  // Set on the request too, so this very first page view is already attributed.
  req.cookies.set(DEVICE_COOKIE, id);
  const res = NextResponse.next({ request: { headers: req.headers } });
  res.cookies.set(DEVICE_COOKIE, id, { httpOnly: true, sameSite: "lax", secure: req.nextUrl.protocol === "https:", path: "/", maxAge: 60 * 60 * 24 * 365 });
  return res;
}

export const config = { matcher: ["/((?!_next/|favicon|icon|api/webhooks|api/cron|api/health).*)"] };
