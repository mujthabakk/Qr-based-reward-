import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { MARK } from "./brand";
import { qrUrl } from "./crypto";
import type { Lang } from "./i18n";

/** Sticker sizes in millimetres, with how many fit on an A4 sheet. */
export const SIZES = {
  s: { w: 25, h: 30, cols: 8, rows: 9, label: "Small, 25 × 30 mm" },
  m: { w: 38, h: 46, cols: 5, rows: 6, label: "Medium, 38 × 46 mm" },
  l: { w: 50, h: 64, cols: 4, rows: 4, label: "Large, 50 × 64 mm" },
  xl: { w: 66, h: 90, cols: 3, rows: 3, label: "Extra large, 66 × 90 mm" },
} as const;
export type SizeKey = keyof typeof SIZES;

const mm = (v: number) => (v * 72) / 25.4;
export const FONT_DIR = path.join(process.cwd(), "assets/fonts");
const NAVY = "#071A3D";
const BLUE = "#1F6BFF";
const MALAYALAM = /[\u0D00-\u0D7F\u200C\u200D]/;

/** The line under the QR. Shop and product names print as the shop typed them. */
const CALL = { en: "Scan and earn points", ml: "Scan ചെയ്യൂ, Points നേടൂ" };

type Doc = PDFKit.PDFDocument;

/** Splits text into Latin and Malayalam runs, because each script lives in its own font file. */
export function runs(s: string) {
  const out: { font: string; text: string }[] = [];
  for (const ch of s) {
    const last = out.at(-1);
    const font = MALAYALAM.test(ch) || (ch === " " && last?.font === "ml") ? "ml" : "la";
    if (last?.font === font) last.text += ch;
    else out.push({ font, text: ch });
  }
  return out;
}

const widthOf = (doc: Doc, s: string, size: number) =>
  runs(s).reduce((w, r) => w + doc.font(r.font).fontSize(size).widthOfString(r.text), 0);

export function drawMark(doc: Doc, x: number, y: number, side: number) {
  doc.save().translate(x, y).scale(side / MARK.size);
  for (const [ex, ey] of MARK.eyes) doc.save().translate(ex, ey).path(MARK.eye).fill(NAVY, "even-odd").restore();
  doc.circle(78, 78, 23).fill(BLUE);
  doc.path(MARK.tick).lineWidth(6.5).lineCap("round").lineJoin("round").stroke("#FFFFFF");
  doc.restore();
}

/** One centred line, with the logo in front if asked. Shrinks to fit, then trims with an ellipsis. */
function line(doc: Doc, s: string, cx: number, y: number, max: number, size: number, logo = false) {
  const min = size * 0.75;
  if (logo) max -= size * 1.3;
  while (size > min && widthOf(doc, s, size) > max) size -= 0.25;
  if (widthOf(doc, s, size) > max) {
    const parts = [...new Intl.Segmenter("ml").segment(s)].map((g) => g.segment);
    while (parts.length && widthOf(doc, parts.join("") + "...", size) > max) parts.pop();
    s = parts.join("").trimEnd() + "...";
  }
  let x = cx - widthOf(doc, s, size) / 2;
  if (logo) {
    x -= size * 0.65;
    drawMark(doc, x, y - size * 0.84, size);
    x += size * 1.3;
  }
  for (const r of runs(s)) {
    doc.font(r.font).fontSize(size);
    // Both fonts share one design but not identical ascents, so align on the baseline.
    doc.text(r.text, x, y, { lineBreak: false, baseline: "alphabetic" });
    x += doc.widthOfString(r.text);
  }
}

function drawQr(doc: Doc, url: string, x: number, y: number, side: number) {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  const n = modules.size;
  const cell = side / n;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; ) {
      if (!modules.data[r * n + c]) { c++; continue; }
      let end = c;
      while (end < n && modules.data[r * n + end]) end++;
      doc.rect(x + c * cell, y + r * cell, (end - c) * cell, cell);
      c = end;
    }
  }
  doc.fill("#000000");
}

export function stickerPdf(input: { size: SizeKey; lang: Lang; merchant: string; product: string; codes: { nonce: string; serial: number }[] }): Promise<Buffer> {
  const S = SIZES[input.size];
  const doc = new PDFDocument({ size: "A4", margin: 0, autoFirstPage: false, info: { Title: `${input.product} QR stickers`, Creator: "Scan It" } });
  doc.registerFont("la", path.join(FONT_DIR, "anek-malayalam-latin-700.ttf"));
  doc.registerFont("ml", path.join(FONT_DIR, "anek-malayalam-malayalam-700.ttf"));
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const left = (210 - S.cols * S.w) / 2;
  const top = (297 - S.rows * S.h) / 2;
  const perPage = S.cols * S.rows;
  const small = input.size === "s";

  input.codes.forEach((code, i) => {
    const slot = i % perPage;
    if (slot === 0) doc.addPage();
    const x = left + (slot % S.cols) * S.w;
    const y = top + Math.floor(slot / S.cols) * S.h;
    const cx = mm(x + S.w / 2);
    const inner = mm(S.w - 4);

    doc.rect(mm(x), mm(y), mm(S.w), mm(S.h)).lineWidth(0.25).stroke("#C9D2E3");

    // The QR needs a clear margin of four modules on every side.
    const side = small ? 19.5 : S.w * 0.74;
    const qrTop = small ? 3 : S.h * 0.175;
    drawQr(doc, qrUrl(code.nonce), mm(x + (S.w - side) / 2), mm(y + qrTop), mm(side));

    doc.fillColor(NAVY);
    if (small) {
      line(doc, `Scan It  #${code.serial}`, cx, mm(y + 28), inner, 6, true);
      return;
    }
    const k = S.w / 38;
    line(doc, input.merchant, cx, mm(y + S.h * 0.105), inner, 8.5 * k);
    const below = qrTop + side;
    const room = S.h - below;
    line(doc, CALL[input.lang], cx, mm(y + below + room * 0.5), inner, 7.5 * k, true);
    line(doc, `${input.product}  #${code.serial}`, cx, mm(y + below + room * 0.78), inner, 5 * k);
  });
  doc.end();
  return done;
}
