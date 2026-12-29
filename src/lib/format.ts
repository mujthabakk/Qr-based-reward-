const TZ = "Asia/Kolkata";
const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: TZ });
const timeFmt = new Intl.DateTimeFormat("en-IN", {
  day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: TZ,
});

export const fmtDate = (d: Date | string) => dateFmt.format(new Date(d));
export const fmtDateTime = (d: Date | string) => timeFmt.format(new Date(d));
export const fmtNum = (n: number) => n.toLocaleString("en-IN");
export const fmtRupees = (paise: number) =>
  "₹" + (paise / 100).toLocaleString("en-IN", { minimumFractionDigits: paise % 100 ? 2 : 0, maximumFractionDigits: 2 });

export const maskPhone = (p: string) => p.slice(0, -7) + "•••••" + p.slice(-2);
export const fmtCode = (c: string) => `${c.slice(0, 3)}-${c.slice(3)}`;

type Rate = { conversionPoints: number; conversionPaise: number };
export const pointsToPaise = (points: number, r: Rate) => Math.floor((points * r.conversionPaise) / r.conversionPoints);
/** The fewest points worth at least this much. */
export const paiseToPoints = (paise: number, r: Rate) => Math.ceil((paise * r.conversionPoints) / r.conversionPaise);
