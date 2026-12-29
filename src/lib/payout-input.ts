import { z } from "zod";
import { optionalText, text } from "./api";

export const payoutAnswer = z.discriminatedUnion("action", [
  z.object({ action: z.literal("paid"), reference: optionalText(40) }),
  z.object({ action: z.literal("reject"), reason: text(200, "Reason") }),
]);
