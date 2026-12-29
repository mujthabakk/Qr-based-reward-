import "server-only";
import { z } from "zod";
import { int, optionalText } from "./api";

export const purchaseQrInput = z.object({ name: optionalText(80), rupees: int(1, 10_000_000, "Purchase amount"), points: int(1, 1_000_000, "Points") });

export const purchaseQrData = ({ rupees, ...i }: z.infer<typeof purchaseQrInput>) => ({ ...i, amountPaise: rupees * 100 });
