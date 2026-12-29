import { z } from "zod";
import { body, route } from "@/lib/api";
import { endSession } from "@/lib/session";

export const POST = route(async (req) => {
  const { kind } = await body(req, z.object({ kind: z.enum(["customer", "user"]) }));
  await endSession(kind);
});
