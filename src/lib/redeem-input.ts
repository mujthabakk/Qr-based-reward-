import { z } from "zod";

export const redemptionCode = z.string().transform((s) => s.toUpperCase().replace(/[^A-Z0-9]/g, "")).pipe(z.string().length(6, "The code has 6 characters"));
