import writeXlsxFile from "write-excel-file/node";
import { z } from "zod";
import { download, placeSlug, route, ymd } from "@/lib/api";
import { EXPORTS, exportRows, istStamp, toCsv } from "@/lib/reports";
import { apiOwner } from "@/lib/session";

export const GET = route(async (req) => {
  const { merchantId } = await apiOwner();
  const q = z.object({ kind: z.enum(EXPORTS), format: z.enum(["csv", "xlsx"]), from: ymd.optional(), to: ymd.optional(), place: z.string().max(120).optional() })
    .parse(Object.fromEntries([...new URL(req.url).searchParams].filter(([, v]) => v)));
  const { header, rows } = await exportRows(merchantId, q.kind, q.from, q.to, q.place);
  const name = `scan-it-${q.kind}${placeSlug(q.place)}.${q.format}`;
  if (q.format === "csv") return download(toCsv(header, rows), name, "text/csv; charset=utf-8");

  const data = [
    header.map((value) => ({ value, fontWeight: "bold" as const })),
    ...rows.map((r) => r.map((v) => (v === null ? null : v instanceof Date ? { value: istStamp(v) } : { value: v }))),
  ];
  const file = await writeXlsxFile(data, { columns: header.map((h) => ({ width: h === "Device" ? 40 : 20 })) }).toBuffer();
  return download(new Uint8Array(file), name, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
});
