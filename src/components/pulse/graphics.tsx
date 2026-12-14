// Small infographics ported from Ahmed's dashboard (Donut, DotStrip, Sparkline), in Salitex colours.
// Plain SVG/CSS. Each draws itself in once when it appears; nothing replays on a data refresh.
import { useEffect, useState } from "react";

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
        style={{ fontSize: size * 0.22 }}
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

/** 30-day trend line that draws itself once. */
export function Sparkline({
  points,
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
  if (!points || points.length < 2)
    return <p className="spark-empty">The trend appears after a few days of numbers.</p>;
  const w = 300;
  const h = height;
  const pad = 6;
  const vs = points.map((p) => p.value);
  const lo = Math.min(...vs, ...(refValue != null ? [refValue] : []));
  const hi = Math.max(...vs, ...(refValue != null ? [refValue] : []));
  const span = hi - lo || 1;
  const xy = points.map(
    (p, i) =>
      [
        pad + (i / (points.length - 1)) * (w - pad * 2),
        pad + (1 - (p.value - lo) / span) * (h - pad * 2),
      ] as const,
  );
  const line = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
  const first = xy[0];
  const last = xy[xy.length - 1];
  if (!first || !last) return null;
  const [ex, ey] = last;
  return (
    <div className="sparkline">
      <div className="spark-box" style={{ height }}>
        <svg
          viewBox={`0 0 ${w} ${h}`}
          preserveAspectRatio="none"
          style={{ height, width: "100%" }}
          role="img"
          aria-label={`Last ${points.length} days, now ${format(vs[vs.length - 1] ?? 0)}`}
        >
          <path
            d={`${line} L${ex} ${h} L${first[0]} ${h} Z`}
            fill={color}
            opacity={on ? 0.1 : 0}
            style={{ transition: "opacity .8s ease .5s" }}
          />
          {refValue != null && (
            <line
              x1={pad}
              x2={w - pad}
              y1={pad + (1 - (refValue - lo) / span) * (h - pad * 2)}
              y2={pad + (1 - (refValue - lo) / span) * (h - pad * 2)}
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
              onClick={() => onPick(i)}
            >
              <i
                data-zoom-origin=""
                className="spark-pt"
                style={{ top: `${((xy[i]?.[1] ?? 0) / h) * 100}%`, background: color }}
              />
            </button>
          ))}
        <i
          className="spark-dot"
          style={{
            left: `${(ex / w) * 100}%`,
            top: `${(ey / h) * 100}%`,
            background: color,
            opacity: on ? 1 : 0,
          }}
        />
      </div>
      <div className="spark-scale">
        <span>{points[0]?.day.slice(5)}</span>
        <span>
          low {format(lo)} · high {format(hi)}
        </span>
        <span>today</span>
      </div>
    </div>
  );
}
