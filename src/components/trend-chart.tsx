"use client";
import { useEffect, useRef, useState } from "react";

type Row = { date: string } & Record<string, number | string>;
type Series = { key: string; label: string; color: string };

const H = 220;
const PAD = { top: 12, right: 12, bottom: 26, left: 48 };
const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });
const full = new Intl.NumberFormat("en-IN");

function niceMax(v: number) {
  if (v <= 4) return 4;
  const step = 10 ** Math.floor(Math.log10(v / 4));
  const unit = [1, 2, 2.5, 5, 10].map((m) => m * step).find((s) => s * 4 >= v && Number.isInteger(s))!;
  return unit * 4;
}

export function TrendChart({ title, rows, series, period }: { title: string; rows: Row[]; series: Series[]; period: "day" | "week" | "month" }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  const [at, setAt] = useState<number>();

  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width));
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, []);

  const label = (d: string) =>
    new Intl.DateTimeFormat("en-IN", period === "month" ? { month: "short", year: "2-digit", timeZone: "UTC" } : { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(d));
  const named = (d: string) => (period === "week" ? `Week of ${label(d)}` : label(d));

  const max = niceMax(Math.max(0, ...rows.flatMap((r) => series.map((s) => Number(r[s.key])))));
  const w = Math.max(10, width - PAD.left - PAD.right);
  const h = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (rows.length > 1 ? (i / (rows.length - 1)) * w : w / 2);
  const y = (v: number) => PAD.top + h - (v / max) * h;
  const every = Math.ceil(rows.length / Math.max(2, Math.floor(w / 80)));
  const move = (n: number) => setAt((i) => Math.min(rows.length - 1, Math.max(0, (i ?? rows.length - 1) + n)));

  return (
    <figure className="card min-w-0 p-4 sm:p-5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg">{title}</h2>
        {series.length > 1 && (
          <span className="flex gap-4 text-sm text-muted">
            {series.map((s) => <span key={s.key} className="flex items-center gap-1.5"><span className="h-0.5 w-4 rounded" style={{ background: s.color }} />{s.label}</span>)}
          </span>
        )}
      </figcaption>
      <div ref={box} className="relative mt-3">
        <svg
          width={width} height={H} role="img" tabIndex={0} aria-label={`${title}. Use the arrow keys to read each value.`} className="block max-w-full"
          onPointerMove={(e) => {
            const px = e.clientX - e.currentTarget.getBoundingClientRect().left - PAD.left;
            setAt(Math.min(rows.length - 1, Math.max(0, Math.round((px / w) * (rows.length - 1)))));
          }}
          onPointerLeave={() => setAt(undefined)} onBlur={() => setAt(undefined)}
          onKeyDown={(e) => { if (e.key === "ArrowLeft") move(-1); if (e.key === "ArrowRight") move(1); }}
        >
          {[0, 1, 2, 3, 4].map((i) => {
            const v = (max / 4) * i;
            return (
              <g key={i}>
                <line x1={PAD.left} x2={PAD.left + w} y1={y(v)} y2={y(v)} stroke="#e3e9f3" />
                <text x={PAD.left - 8} y={y(v) + 4} textAnchor="end" fontSize="12" fill="#55647f" className="tabular-nums">{max >= 10_000 ? compact.format(v) : full.format(v)}</text>
              </g>
            );
          })}
          {rows.map((r, i) => (rows.length - 1 - i) % every === 0 && (
            <text key={r.date} x={x(i)} y={H - 6} fontSize="12" fill="#55647f" textAnchor={i === rows.length - 1 ? "end" : i === 0 ? "start" : "middle"}>{label(r.date)}</text>
          ))}
          {at !== undefined && <line x1={x(at)} x2={x(at)} y1={PAD.top} y2={PAD.top + h} stroke="#8a98b0" />}
          {series.map((s) => {
            const pts = rows.map((r, i) => `${x(i)},${y(Number(r[s.key]))}`);
            return (
              <g key={s.key}>
                {series.length === 1 && <polygon points={`${x(0)},${y(0)} ${pts.join(" ")} ${x(rows.length - 1)},${y(0)}`} fill={s.color} opacity="0.1" />}
                <polyline points={pts.join(" ")} fill="none" stroke={s.color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
                {at !== undefined && <circle cx={x(at)} cy={y(Number(rows[at][s.key]))} r="5" fill={s.color} stroke="#fff" strokeWidth="2" />}
              </g>
            );
          })}
        </svg>
        {at !== undefined && (
          <div className="pointer-events-none absolute top-0 z-10 rounded-lg border border-line bg-white px-3 py-2 text-sm shadow-md"
            style={x(at) > width / 2 ? { right: width - x(at) + 10 } : { left: x(at) + 10 }}>
            <p className="whitespace-nowrap text-muted">{named(rows[at].date)}</p>
            {series.map((s) => (
              <p key={s.key} className="flex items-center gap-2 whitespace-nowrap"><span className="h-0.5 w-3 rounded" style={{ background: s.color }} /><strong>{full.format(Number(rows[at][s.key]))}</strong><span className="text-muted">{s.label}</span></p>
            ))}
          </div>
        )}
      </div>
      <details className="mt-2 text-sm">
        <summary className="link w-fit">Show as table</summary>
        <div className="mt-2 max-h-60 overflow-auto">
          <table className="w-full text-left tabular-nums [&_td]:border-t [&_td]:border-line [&_td]:py-1">
            <thead><tr><th>Date</th>{series.map((s) => <th key={s.key} className="text-right">{s.label}</th>)}</tr></thead>
            <tbody>{rows.toReversed().map((r) => <tr key={r.date}><td>{named(r.date)}</td>{series.map((s) => <td key={s.key} className="text-right">{full.format(Number(r[s.key]))}</td>)}</tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}
