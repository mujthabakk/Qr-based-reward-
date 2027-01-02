import "server-only";
import { NextResponse } from "next/server";
import { z } from "zod";
import { env } from "./env";
import { AppError } from "./errors";

type Ctx = { params: Promise<Record<string, string>> };
type Handler = (req: Request, params: Record<string, string>) => Promise<unknown>;

/** Browsers always send Origin on cross-site writes, so a mismatch means another site is making the request. */
function assertSameOrigin(req: Request) {
  if (req.method === "GET" || req.method === "HEAD") return;
  const origin = req.headers.get("origin");
  if (!origin) return;
  const allowed = [new URL(env().NEXT_PUBLIC_APP_URL).host, req.headers.get("host")];
  let host: string | null = null;
  try {
    host = new URL(origin).host;
  } catch {}
  if (!host || !allowed.includes(host)) throw new AppError("bad_origin", "Request refused.", 403);
}

/** Wraps a route handler: return a value to send JSON, or a Response to send as is. */
export function route(handler: Handler, opts: { crossSite?: boolean } = {}) {
  return async (req: Request, ctx: Ctx) => {
    try {
      if (!opts.crossSite) assertSameOrigin(req);
      const out = await handler(req, await ctx.params);
      return out instanceof Response ? out : NextResponse.json(out ?? { ok: true });
    } catch (e) {
      if (e instanceof AppError) return NextResponse.json({ code: e.code, error: e.message }, { status: e.status });
      if (e instanceof z.ZodError) {
        const i = e.issues[0];
        return NextResponse.json({ code: "invalid_input", error: i.message, field: i.path.join(".") }, { status: 400 });
      }
      console.error(`${req.method} ${new URL(req.url).pathname}`, e);
      return NextResponse.json({ code: "server_error", error: "Something went wrong. Please try again." }, { status: 500 });
    }
  };
}

export async function body<T extends z.ZodType>(req: Request, schema: T): Promise<z.infer<T>> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw new AppError("invalid_input", "Invalid request.");
  }
  return schema.parse(json);
}

/** Sends a file as a stream, because Vercel caps ordinary responses at 4.5 MB. */
export function download(data: string | Uint8Array, filename: string, type: string) {
  return new Response(new Blob([data as BlobPart]).stream(), {
    headers: { "Content-Type": type, "Content-Disposition": `attachment; filename="${filename}"`, "Cache-Control": "private, no-store" },
  });
}

/** For file names: "Tirur, Malappuram" becomes "-tirur-malappuram". */
export const placeSlug = (place?: string | null) => (place ? `-${place.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}` : "");

// Field helpers for values that arrive from HTML forms as strings.
export const text = (max = 120, label = "This field") =>
  z.string().trim().min(1, `${label} is required`).max(max, `${label} is too long`);
export const optionalText = (max = 200) =>
  z.string().trim().max(max).optional().transform((v) => v || null);
export const int = (min: number, max: number, label: string) =>
  z.coerce.number({ error: `${label} must be a number` }).int(`${label} must be a whole number`)
    .min(min, `${label} must be at least ${min}`).max(max, `${label} must be at most ${max}`);
export const optionalInt = (min: number, max: number, label: string) =>
  z.preprocess((v) => (v === "" || v == null ? null : v), int(min, max, label).nullable());
export const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")
  .refine((s) => !Number.isNaN(Date.parse(s)), "Pick a valid date");
