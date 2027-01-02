import "server-only";
import path from "node:path";
import PDFDocument from "pdfkit";
import writeXlsxFile from "write-excel-file/node";
import { fmtDate, fmtDateTime, fmtNum } from "./format";
import { GROUPS, type MoneyReport, type Totals } from "./money-report";
import { istStamp, toCsv } from "./reports";
import { drawMark, FONT_DIR, runs } from "./stickers";

type Cell = string | number | null | Date | { paise: number };
type Column = { label: string; right?: true; width: number };
type Sheet = { title: string; columns: Column[]; rows: Cell[][]; total?: Cell[]; empty?: string };

export const KINDS = { DISCOUNT: "Discount", CASHBACK: "Cash", UPI: "UPI" };

/** One description of the report; the CSV, Excel and PDF files are all drawn from it. */
function sheets(r: MoneyReport, service: boolean): Sheet[] {
  const item = service ? "Purchase QR" : "Product";
  const totals = (first: string): Column[] => [
    { label: first, width: 3 }, { label: "Coupons used", right: true, width: 1.2 }, { label: "Points given", right: true, width: 1.2 },
    { label: "Points redeemed", right: true, width: 1.4 }, { label: "Rupees spent", right: true, width: 1.3 },
  ];
  const row = (label: string, t: Totals): Cell[] => [label, t.coupons, t.given, t.redeemed, { paise: t.paise }];
  return [
    {
      title: "Summary", columns: [{ label: "Item", width: 3 }, { label: "Total", right: true, width: 2.8 }],
      rows: [
        ["Coupons used (QR scans)", r.total.coupons], ["Customers who collected points", r.customers],
        ["Points given", r.total.given], ["Worth of points given (rupees, at today's rate)", { paise: r.givenPaise }],
        ["Points redeemed", r.total.redeemed], ["Number of redemptions", r.redemptions.length],
        ["Spent as discount (rupees)", { paise: r.kinds.DISCOUNT }], ["Spent as cash (rupees)", { paise: r.kinds.CASHBACK }], ["Spent by UPI (rupees)", { paise: r.kinds.UPI }],
      ],
      total: ["Total rupees spent", { paise: r.total.paise }],
    },
    { title: `By ${GROUPS[r.filter.group].toLowerCase()}`, columns: totals(GROUPS[r.filter.group]), rows: r.byPeriod.map((b) => row(b.label, b)), total: row("Total", r.total), empty: "Nothing in this period." },
    { title: `By ${item === "Product" ? "product" : item}`, columns: totals(item), rows: r.byItem.map((b) => row(b.label, b)), total: row("Total", r.total), empty: "Nothing in this period." },
    { title: "By place", columns: totals("Place"), rows: r.byPlace.map((b) => row(b.label, b)), total: row("Total", r.total), empty: "Nothing in this period." },
    {
      title: "Redemptions",
      columns: [
        { label: "Date", width: 1.6 }, { label: "Customer", width: 1.4 }, { label: "Phone", width: 1.2 }, { label: "Paid as", width: 0.8 }, { label: "Points", right: true, width: 0.7 },
        { label: "Rupees", right: true, width: 0.9 }, { label: "Done by", width: 1 }, { label: "UPI ID", width: 2.2 }, { label: "UPI reference", width: 1.2 },
      ],
      rows: r.redemptions.map((x) => [x.at, x.name, x.phone, KINDS[x.kind], x.points, { paise: x.paise }, x.staff, x.upiId, x.note]),
      total: ["Total", null, null, null, r.total.redeemed, { paise: r.total.paise }, null, null, null], empty: "No points were redeemed in this period.",
    },
  ];
}

const about = (r: MoneyReport, service: boolean) => [
  ["Shop", r.shop], ["Period", r.period], [service ? "Purchase QR" : "Product", r.item ?? "All"], ["Place", r.place ?? "All"], ["Made on", istStamp(r.madeAt)],
  ...(r.waiting.count ? [["Not included", `${r.waiting.count} UPI request${r.waiting.count === 1 ? "" : "s"} still to be paid, Rs ${fmtNum(r.waiting.paise / 100)}`]] : []),
];

const plain = (c: Cell) => (c !== null && typeof c === "object" && "paise" in c ? c.paise / 100 : c);

export function reportCsv(r: MoneyReport, service: boolean) {
  const lines: Parameters<typeof toCsv>[1] = [...about(r, service)];
  for (const s of sheets(r, service)) lines.push([], [s.title], s.columns.map((c) => c.label), ...[...s.rows, ...(s.total ? [s.total] : [])].map((x) => x.map(plain)));
  return toCsv(["Scan It financial report"], lines);
}

export async function reportXlsx(r: MoneyReport, service: boolean) {
  const cell = (c: Cell, bold = false) => {
    if (c === null) return null;
    const fontWeight = bold ? ("bold" as const) : undefined;
    if (typeof c === "number") return { value: c, format: "#,##0", fontWeight };
    if (typeof c === "string") return { value: c, fontWeight };
    return c instanceof Date ? { value: istStamp(c), fontWeight } : { value: c.paise / 100, format: "#,##0.00", fontWeight };
  };
  const head = (s: Sheet) => s.columns.map((c) => ({ value: c.label, fontWeight: "bold" as const, align: c.right ? ("right" as const) : undefined, backgroundColor: "#E8F0FF" }));
  const file = await writeXlsxFile(
    sheets(r, service).map((s, i) => ({
      sheet: s.title,
      columns: s.columns.map((c) => ({ width: Math.max(14, Math.round(c.width * 15)) })),
      data: [
        ...(i ? [] : [[{ value: "Scan It financial report", fontWeight: "bold" as const }], ...about(r, service).map(([k, v]) => [{ value: k }, { value: v }]), []]),
        head(s), ...s.rows.map((x) => x.map((c) => cell(c))), ...(s.total ? [s.total.map((c) => cell(c, true))] : []),
      ],
    })),
  ).toBuffer();
  return new Uint8Array(file);
}

const NAVY = "#071A3D", MUTED = "#55647F", LINE = "#D9E1EE", M = 40, ROW = 19;

export function reportPdf(r: MoneyReport, service: boolean): Promise<Buffer> {
  const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 0, bufferPages: true, info: { Title: `Financial report, ${r.shop}`, Creator: "Scan It" } });
  doc.registerFont("ml", path.join(FONT_DIR, "anek-malayalam-malayalam-700.ttf"));
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => { doc.on("end", () => resolve(Buffer.concat(chunks))); doc.on("error", reject); });
  const W = doc.page.width - M * 2, bottom = doc.page.height - 45;

  // Helvetica has no rupee sign, and only Western European letters.
  const clean = (s: string) => runs(s.replace(/₹/g, "Rs ")).map((x) => (x.font === "ml" ? x : { ...x, text: x.text.replace(/[^\x20-\x7E\u00A1-\u00FF]/g, (c) => (/\s/.test(c) ? " " : "?")) }));
  const text = (s: string, x: number, y: number, o: { size?: number; bold?: boolean; color?: string; max?: number; right?: boolean } = {}) => {
    const size = o.size ?? 9;
    const font = (f: string) => doc.font(f === "ml" ? "ml" : o.bold ? "Helvetica-Bold" : "Helvetica").fontSize(size);
    const width = (t: string) => clean(t).reduce((w, p) => w + font(p.font).widthOfString(p.text), 0);
    if (o.max && width(s) > o.max) {
      const parts = [...new Intl.Segmenter("ml").segment(s)].map((g) => g.segment);
      while (parts.length && width(parts.join("") + "...") > o.max) parts.pop();
      s = parts.join("").trimEnd() + "...";
    }
    if (o.right) x += o.max! - width(s);
    for (const p of clean(s)) {
      font(p.font).fillColor(o.color ?? NAVY).text(p.text, x, y, { lineBreak: false, baseline: "alphabetic" });
      x += doc.widthOfString(p.text);
    }
  };
  const show = (c: Cell) => (c === null ? "" : typeof c === "number" ? fmtNum(c) : typeof c === "string" ? c : c instanceof Date ? fmtDateTime(c)
    : (c.paise / 100).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));

  drawMark(doc, M, 34, 26);
  text("Financial report", M + 36, 54, { size: 20, bold: true });
  let y = 84;
  for (const [k, v] of about(r, service)) { text(k, M, y, { color: MUTED }); text(v, M + 80, y, { bold: true, max: W - 80 }); y += 15; }
  y += 12;

  for (const s of sheets(r, service)) {
    const sum = s.columns.reduce((n, c) => n + c.width, 0);
    const width = s.title === "Summary" ? W * 0.55 : W;
    const line = (cells: Cell[], style: "head" | "row" | "total") => {
      if (style === "head") doc.rect(M, y, width, ROW).fill("#E8F0FF");
      let x = M;
      s.columns.forEach((c, i) => {
        const w = (c.width / sum) * width;
        text(show(cells[i]), x + 6, y + 13, { bold: style !== "row", max: w - 12, right: c.right });
        x += w;
      });
      y += ROW;
      doc.moveTo(M, y).lineTo(M + width, y).lineWidth(0.5).stroke(LINE);
    };
    const start = (title: string) => { text(title, M, y + 12, { size: 13, bold: true }); y += 22; line(s.columns.map((c) => c.label), "head"); };
    // Keep a heading together with at least two of its rows.
    if (y + 22 + ROW * 3 > bottom) { doc.addPage(); y = M; }
    start(s.title);
    if (!s.rows.length) { text(s.empty ?? "", M + 6, y + 13, { color: MUTED }); y += ROW + 16; continue; }
    const all: [Cell[], "row" | "total"][] = [...s.rows.map((x): [Cell[], "row"] => [x, "row"]), ...(s.total ? [[s.total, "total"] as [Cell[], "total"]] : [])];
    for (const [cells, style] of all) {
      if (y + ROW > bottom) { doc.addPage(); y = M; start(`${s.title} (continued)`); }
      line(cells, style);
    }
    y += 18;
  }

  const { count } = doc.bufferedPageRange();
  for (let i = 0; i < count; i++) {
    doc.switchToPage(i);
    text(`Scan It, ${fmtDate(r.madeAt)}`, M, doc.page.height - 22, { size: 8, color: MUTED });
    text(`Page ${i + 1} of ${count}`, M, doc.page.height - 22, { size: 8, color: MUTED, max: W, right: true });
  }
  doc.end();
  return done;
}
