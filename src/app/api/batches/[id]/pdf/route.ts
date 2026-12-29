import { download, route } from "@/lib/api";
import { db } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { apiOwner } from "@/lib/session";
import { SIZES, stickerPdf, type SizeKey } from "@/lib/stickers";

const PER_FILE = 1000;

export const GET = route(async (req, { id }) => {
  const { merchantId, merchant } = await apiOwner();
  const q = new URL(req.url).searchParams;
  const size = (q.get("size") ?? "m") as SizeKey;
  const part = Math.max(1, Number(q.get("part")) || 1);
  if (!Object.hasOwn(SIZES, size)) throw new AppError("invalid_input", "Unknown sticker size.");
  const batch = await db.qrBatch.findFirst({ where: { id, merchantId }, include: { product: true } });
  if (!batch) throw new AppError("not_found", "Batch not found.", 404);
  // Used and cancelled stickers are left out, so a reprint never contains dead codes.
  const codes = await db.qrCode.findMany({
    where: { batchId: id, status: "UNUSED", serial: { gt: (part - 1) * PER_FILE, lte: part * PER_FILE } },
    orderBy: { serial: "asc" }, select: { nonce: true, serial: true },
  });
  if (!codes.length) throw new AppError("empty", "No unused stickers to print here.", 404);
  const pdf = await stickerPdf({ size, lang: merchant.stickerLang === "ml" ? "ml" : "en", merchant: merchant.name, product: batch.product.name, codes });
  return download(new Uint8Array(pdf), `stickers-${id.slice(-6)}-${size}-part${part}.pdf`, "application/pdf");
});
