// Small infographics ported from Ahmed's dashboard (Donut, DotStrip, Sparkline), in Salitex colours.
// Plain SVG/CSS. Each draws itself in once when it appears; nothing replays on a data refresh.
import { useEffect, useState } from "react";
import { ResetChip, useChartZoom } from "./chart-zoom";

const EASE = "cubic-bezier(.2,.7,.2,1)";
function useOn(delay = 60) {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setOn(true), delay);
    return () => clearTimeout(t);
  }, [delay]);
  return on;
}

export type DonutPart = { value: number; color: string; label: string };
/** Donut of parts, with the big text in the middle. */
export function Donut({
  parts,
  size = 132,
  stroke = 16,
  center,
  sub,
}: {
  parts: DonutPart[];
  size?: number;
  stroke?: number;
  center: string;
  sub?: string;
}) {
  const on = useOn();
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0) || 1;
  let acc = 0;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={parts.map((p) => `${p.label} ${Math.round(p.value).toLocaleString()}`).join(", ")}
      className="graphic-donut"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="rgba(35,31,32,.07)"
        strokeWidth={stroke}
      />
      {parts.map((p, i) => {
        const len = (Math.max(0, p.value) / total) * C;
        const off = acc;
        acc += len;
        return (
          <circle
            key={p.label}
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={p.color}
            strokeWidth={stroke}
            strokeDasharray={`${on ? Math.max(0, len - 2) : 0} ${C}`}
            strokeDashoffset={-off}
            transform={`rotate(-90 ${size / 2} ${size / 2})`}
            style={{ transition: `stroke-dasharray .9s ${EASE} ${i * 0.12}s` }}
          />
        );
      })}
      <text
        x="50%"
        y={sub ? "46%" : "50%"}
        textAnchor="middle"
        dominantBaseline="central"
        className="graphic-center"
        style={{
          fontSize: Math.min(
            size * 0.22,
            ((size - stroke * 2 - 6) / Math.max(center.length, 3)) * 1.6,
          ),
        }}
      >
        {center}
      </text>
      {sub && (
        <text
          x="50%"
          y="63%"
          textAnchor="middle"
          dominantBaseline="central"
          className="graphic-sub"
          style={{ fontSize: size * 0.09 }}
        >
          {sub}
        </text>
      )}
    </svg>
  );
}

export type DotGroup = { n: number; color: string; label: string };
/** One dot per item, coloured by group ("3 of 24 lots red"). */
export function DotStrip({ groups, max = 60 }: { groups: DotGroup[]; max?: number }) {
  const dots = groups.flatMap((g, gi) =>
    Array.from({ length: Math.min(g.n, max) }, (_, i) => ({ color: g.color, key: `${gi}-${i}` })),
  );
  return (
    <div className="dot-strip">
      <div
        className="dot-row"
        role="img"
        aria-label={groups.map((g) => `${g.label} ${g.n}`).join(", ")}
      >
        {dots.map((x, i) => (
          <span
            key={x.key}
            className="anim-dot"
            style={{ backgroundColor: x.color, animationDelay: `${i * 22}ms` }}
          />
        ))}
      </div>
      <div className="dot-legend">
        {groups.map((g) => (
          <span key={g.label}>
            <i style={{ backgroundColor: g.color }} />
            {g.label} <strong>{g.n}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * A smooth line through the points (monotone cubic), so the curve never overshoots the data.
 * Falls back to straight segments when there are fewer than three points.
 */
function smoothPath(xy: readonly (readonly [number, number])[]): string {
  if (xy.length < 2) return "";
  const first = xy[0]!;
  let d = `M${first[0].toFixed(1)} ${first[1].toFixed(1)}`;
  if (xy.length === 2) {
    const second = xy[1]!;
    return `${d}L${second[0].toFixed(1)} ${second[1].toFixed(1)}`;
  }
  for (let i = 0; i < xy.length - 1; i++) {
    const p0 = xy[i - 1] ?? xy[i]!;
    const p1 = xy[i]!;
    const p2 = xy[i + 1]!;
    const p3 = xy[i + 2] ?? p2;
    // Catmull-Rom, expressed as a cubic bezier (tension 1/6 keeps it calm)
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  return d;
}

/** "2026-11-01" → "1 Nov" (the range label under a trend line). */
const shortDay = (iso: string) =>
  new Date(`${iso.length === 7 ? `${iso}-01` : iso}T12:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });

/** 30-day trend line that draws itself once. */
export function Sparkline({
  points: allPoints,
  color,
  height = 64,
  format = (v: number) => String(Math.round(v)),
  refValue,
  onPick,
  inner = false,
}: {
  points: { day: string; value: number }[];
  color: string;
  height?: number;
  format?: ((v: number) => string) | undefined;
  refValue?: number | undefined;
  /** tap a point: that day opens in a window that grows from the point itself */
  onPick?: ((i: number) => void) | undefined;
  /** the points sit inside a window that is already open: the deeper layer slides in, no new zoom */
  inner?: boolean;
}) {
  const on = useOn(120);
  const zoom = useChartZoom<HTMLDivElement>(allPoints?.length ?? 0);
  const points = allPoints ? allPoints.slice(zoom.start, zoom.end) : allPoints;
  if (!points || points.length < 2)
    return <p className="spark-empty">The trend appears after a few days of numbers.</p>;
  const w = 300;
  const h = height;
  // the line sits inside the box on every side, so a rounded cap and the "now" dot are never cut off
  const padX = 6;
  const padY = 8;
  const vs = points.map((p) => p.value);
  const lo = Math.min(...vs, ...(refValue != null ? [refValue] : []));
  const hi = Math.max(...vs, ...(refValue != null ? [refValue] : []));
  const span = hi - lo || 1;
  const xy = points.map(
    (p, i) =>
      [
        padX + (i / (points.length - 1)) * (w - padX * 2),
        padY + (1 - (p.value - lo) / span) * (h - padY * 2),
      ] as const,
  );
  const line = smoothPath(xy);
  const first = xy[0];
  const last = xy[xy.length - 1];
  if (!first || !last) return null;
  const [ex, ey] = last;
  const gid = `spark-${color.replace(/[^a-z0-9]/gi, "")}-${h}`;
  return (
    <div className="sparkline chart-zoomable" ref={zoom.ref} {...zoom.bind}>
      {zoom.zoomed && <ResetChip reset={zoom.reset} />}
      <div className="spark-box" style={{ height }}>
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          style={{ height, width: "100%" }}
          role="img"
          aria-label={`${shortDay(points[0]!.day)} to today, ${points.length} days, now ${format(vs[vs.length - 1] ?? 0)}`}
        >
          <defs>
            <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={color} stopOpacity="0.01" />
            </linearGradient>
          </defs>
          <path
            d={`${line} L${(w - padX).toFixed(1)} ${h} L${padX.toFixed(1)} ${h} Z`}
            fill={`url(#${gid})`}
            opacity={on ? 1 : 0}
            style={{ transition: "opacity .8s ease .25s" }}
          />
          {refValue != null && (
            <line
              x1={padX}
              x2={w - padX}
              y1={padY + (1 - (refValue - lo) / span) * (h - padY * 2)}
              y2={padY + (1 - (refValue - lo) / span) * (h - padY * 2)}
              stroke="var(--saffron)"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
          )}
          <path
            d={line}
            fill="none"
            stroke={color}
            strokeWidth="2.2"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            pathLength="1"
            style={{
              strokeDasharray: 1,
              strokeDashoffset: on ? 0 : 1,
              transition: `stroke-dashoffset 1.1s ${EASE}`,
            }}
          />
        </svg>
        <i
          className="spark-dot"
          style={{
            left: `${Math.min(99, Math.max(1, (ex / w) * 100))}%`,
            top: `${Math.min(96, Math.max(4, (ey / h) * 100))}%`,
            background: color,
            opacity: on ? 1 : 0,
          }}
        />
        {onPick &&
          points.map((p, i) => (
            <button
              type="button"
              key={p.day}
              className="spark-hit"
              {...(inner ? { "data-inner": "" } : { "data-zoom": "" })}
              aria-label={`${p.day}: ${format(p.value)}`}
              style={{
                left: `${((xy[i]?.[0] ?? 0) / w) * 100}%`,
                width: `${100 / points.length}%`,
              }}
              onClick={() => onPick(zoom.start + i)}
            >
              <i
                data-zoom-origin=""
                className="spark-pt"
                style={{ top: `${((xy[i]?.[1] ?? 0) / h) * 100}%`, background: color }}
              />
            </button>
          ))}
      </div>
      <div className="spark-scale">
        <span className="spark-from">{points[0] ? shortDay(points[0].day) : ""}</span>
        <span className="spark-range">
          low {format(lo)} · high {format(hi)}
        </span>
        <span className="spark-to">
          {zoom.zoomed ? (points[points.length - 1]?.day.slice(5) ?? "") : "today"}
        </span>
      </div>
    </div>
  );
}
