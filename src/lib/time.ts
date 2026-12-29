// India has one time zone and no daylight saving, so a fixed offset is exact.
const IST_MS = 5.5 * 60 * 60 * 1000;
export const DAY_MS = 86_400_000;

const pad = (n: number) => String(n).padStart(2, "0");

export function istParts(d = new Date()) {
  const s = new Date(d.getTime() + IST_MS);
  return { year: s.getUTCFullYear(), month: s.getUTCMonth() + 1, day: s.getUTCDate() };
}

/** YYYY-MM-DD in India. */
export function istDate(d = new Date()) {
  const { year, month, day } = istParts(d);
  return `${year}-${pad(month)}-${pad(day)}`;
}

/** The instant an Indian calendar day starts. */
export const istStart = (ymd: string) => new Date(`${ymd}T00:00:00+05:30`);
export const istEnd = (ymd: string) => new Date(istStart(ymd).getTime() + DAY_MS - 1);

export function istMonthStart(d = new Date()) {
  const { year, month } = istParts(d);
  return istStart(`${year}-${pad(month)}-01`);
}

export const addDays = (d: Date, days: number) => new Date(d.getTime() + days * DAY_MS);
