import { z } from "zod";
import { download, placeSlug, route } from "@/lib/api";
import { moneyReport, reportFilter, reportRange } from "@/lib/money-report";
import { reportCsv, reportPdf, reportXlsx } from "@/lib/report-files";
import { apiOwner } from "@/lib/session";

const FILES = {
  csv: { make: reportCsv, type: "text/csv; charset=utf-8" },
  xlsx: { make: reportXlsx, type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
  pdf: { make: reportPdf, type: "application/pdf" },
};

export const GET = route(async (req) => {
  const { merchant } = await apiOwner();
  const q = Object.fromEntries(new URL(req.url).searchParams);
  const format = z.enum(["csv", "xlsx", "pdf"]).parse(q.format);
  const filter = reportFilter(q);
  const report = await moneyReport(merchant, filter);
  const { from, to } = reportRange(filter);
  const dates = from || to ? [from ?? "start", to ?? "today"].join("-to-") : "all-time";
  const { make, type } = FILES[format];
  return download(await make(report, merchant.kind === "SERVICE"), `scan-it-report${placeSlug(report.place)}-${dates}.${format}`, type);
});
