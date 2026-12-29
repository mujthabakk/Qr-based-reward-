import { z } from "zod";
import { optionalText, text } from "./api";

export const BUSINESS_TYPES = ["Proprietorship", "Partnership", "LLP", "Private limited company", "Society or trust", "Individual"] as const;

const compact = (max = 40) => z.string().max(max).transform((s) => s.replace(/[\s-]/g, "").toUpperCase());

export const kycInput = z.object({
  legalName: text(120, "Legal name"), businessType: z.enum(BUSINESS_TYPES), address: text(300, "Address"),
  pan: compact().pipe(z.string().regex(/^[A-Z]{5}\d{4}[A-Z]$/, "Enter a valid PAN, like ABCDE1234F")),
  gstin: optionalText(40).transform((s) => s?.replace(/\s/g, "").toUpperCase() ?? null)
    .refine((s) => !s || /^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]{3}$/.test(s), "Enter a valid 15-character GSTIN, or leave it empty"),
  accountName: text(120, "Account holder"),
  account: compact().pipe(z.string().regex(/^\d{8,18}$/, "The account number has 8 to 18 digits")),
  account2: compact(),
  ifsc: compact().pipe(z.string().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, "Enter a valid IFSC, like SBIN0001234")),
}).refine((i) => i.account === i.account2, "The two account numbers are not the same");
