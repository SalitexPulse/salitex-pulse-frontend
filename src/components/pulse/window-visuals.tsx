// Round 9 (C): the rest of the window kit. Every window is built from these (and from window-kit.tsx):
// flat tinted tiles, gauges, rings, mini columns, heat strips, stacked bars, bubbles, alert cards.
// Colours: ink, pink, green (plus amber for "watch"). No tables here: a table may only sit in <Records> at the very bottom.
import { useState, type ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, ChevronDown, type LucideIcon } from "lucide-react";
import type { FieldSource } from "@/lib/pulse/not-live";
import { Donut } from "./graphics";
import { ResetChip, useChartZoom } from "./chart-zoom";
import { CheckingPill, NotLivePill } from "./not-live";

const INK = "var(--foreground)";
const PINK = "var(--primary)";
const GREEN = "var(--emerald)";
const AMBER = "var(--saffron)";

/**
 * A flat tinted tile: icon, tiny caps label, one big number, optional up/down arrow against a reference.
 * A Not-live tile keeps the same shape, muted, with the pill.
 */
export function Tile({
  icon: Icon,
  label,
  value,
  delta,
  tone = "ink",
  source,
  sub,
  lowIsGood = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string | null;
  /** % against the reference (last 7 days ...); null = no arrow */
  delta?: number | null;
  tone?: "ink" | "pink" | "green";
  source?: FieldSource | undefined;
  sub?: string;
  lowIsGood?: boolean;
}) {
  const dead = source?.status === "not_live" || value == null;
  const up = (delta ?? 0) >= 0;
  const good = lowIsGood ? !up : up;
  return (
    <div className={`tile tile-${tone} ${dead ? "is-muted" : ""}`}>
      <span className="tile-label">
        <Icon size={14} strokeWidth={1.7} aria-hidden="true" />
        {label}
      </span>
      <b className="tile-value">{dead ? "–" : value}</b>
      {dead && source ? <NotLivePill source={source} /> : null}
      {!dead && source?.status === "checking" ? <CheckingPill source={source} /> : null}
      {!dead && delta != null && Number.isFinite(delta) ? (
        <span className={`tile-delta ${good ? "good" : "bad"}`}>
          {up ? <ArrowUpRight size={14} /> : <ArrowDownRight size={14} />}
          {Math.abs(Math.round(delta))}%{sub ? <i> {sub}</i> : null}
        </span>
      ) : sub && !dead ? (
        <span className="tile-delta">{sub}</span>
      ) : null}
    </div>
  );
}
export const TileRow = ({ children }: { children: ReactNode }) => (
  <div className="tile-row">{children}</div>
);

/** Half-circle gauge with bands (red / amber / green) and the number in the middle. */
export function Gauge({
  value,
  max,
  bands,
  center,
  sub,
  size = 150,
}: {
  value: number | null;
  max: number;
  bands: { to: number; color: string }[];
  center: string;
  sub?: string;
  size?: number;
}) {
  const w = size;
  const h = size * 0.62;
  const cx = w / 2;
  const cy = h - 6;
  const r = w / 2 - 12;
  const pt = (f: number, rad = r) => {
    const a = Math.PI * (1 - Math.min(1, Math.max(0, f)));
    return [cx + rad * Math.cos(a), cy - rad * Math.sin(a)] as const;
  };
  let from = 0;
  const arcs = bands.map((b) => {
    const to = Math.min(1, b.to / max);
    const [x0, y0] = pt(from);
    const [x1, y1] = pt(to);
    from = to;
    return {
      d: `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`,
      color: b.color,
    };
  });
  const marker = value == null ? null : pt(value / max, r);
  return (
    <svg
      className="gauge"
      width={w}
      height={h + 6}
      viewBox={`0 0 ${w} ${h + 6}`}
      role="img"
      aria-label={`${center}${sub ? ` ${sub}` : ""}`}
    >
      {arcs.map((a, i) => (
        <path
          key={i}
          d={a.d}
          fill="none"
          stroke={a.color}
          strokeWidth={11}
          opacity={value == null ? 0.25 : 1}
        />
      ))}
      {marker && (
        <circle cx={marker[0]} cy={marker[1]} r={7} fill="#fff" stroke={INK} strokeWidth={2.6} />
      )}
      <text
        x={cx}
        y={cy - r * 0.34}
        textAnchor="middle"
        className="graphic-center"
        style={{ fontSize: size * 0.2 }}
      >
        {center}
      </text>
      {sub && (
        <text
          x={cx}
          y={cy - r * 0.34 + 14}
          textAnchor="middle"
          className="graphic-sub"
          style={{ fontSize: 11 }}
        >
          {sub}
        </text>
      )}
    </svg>
  );
}

/** Ring with a pace tick: how much is done, and where it should be by today. */
export function PaceRing({
  pct,
  pacePct,
  center,
  sub,
  size = 176,
}: {
  pct: number;
  pacePct: number;
  center: string;
  sub: string;
  size?: number;
}) {
  const stroke = 18;
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const c = size / 2;
  const f = Math.min(1, Math.max(0, pct / 100));
  const a = (Math.min(100, Math.max(0, pacePct)) / 100) * 2 * Math.PI - Math.PI / 2;
  const tick = (rad: number) => [c + rad * Math.cos(a), c + rad * Math.sin(a)] as const;
  const [x0, y0] = tick(r - stroke / 2 - 4);
  const [x1, y1] = tick(r + stroke / 2 + 4);
  return (
    <svg
      className="pace-ring"
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={`${center} ${sub}, pace ${Math.round(pacePct)}%`}
    >
      <circle cx={c} cy={c} r={r} fill="none" stroke="rgba(35,31,32,.08)" strokeWidth={stroke} />
      <circle
        cx={c}
        cy={c}
        r={r}
        fill="none"
        stroke={pct < pacePct ? PINK : GREEN}
        strokeWidth={stroke}
        strokeDasharray={`${f * C} ${C}`}
        strokeLinecap="round"
        transform={`rotate(-90 ${c} ${c})`}
      />
      <line x1={x0} y1={y0} x2={x1} y2={y1} stroke={INK} strokeWidth={3} strokeLinecap="round" />
      <text
        x="50%"
        y="46%"
        textAnchor="middle"
        dominantBaseline="central"
        className="graphic-center"
        style={{ fontSize: size * 0.24 }}
      >
        {center}
      </text>
      <text
        x="50%"
        y="63%"
        textAnchor="middle"
        dominantBaseline="central"
        className="graphic-sub"
        style={{ fontSize: 12 }}
      >
        {sub}
      </text>
    </svg>
  );
}

/** Mini columns (one per hour); the peak is dark, tap one to open it. */
export function MiniColumns({
  rows: allRows,
  format,
  onPick,
  every = 6,
}: {
  rows: { key: string; label: string; value: number }[];
  format: (n: number) => string;
  onPick?: (key: string) => void;
  /** print every n-th label */
  every?: number;
}) {
  const zoom = useChartZoom<HTMLDivElement>(allRows.length);
  const rows = allRows.slice(zoom.start, zoom.end);
  const max = Math.max(...rows.map((r) => r.value), 1);
  const peak = rows.reduce((m, r, i) => (r.value > (rows[m]?.value ?? -1) ? i : m), 0);
  return (
    <div className="chart-zoomable" ref={zoom.ref} {...zoom.bind}>
      {zoom.zoomed && <ResetChip reset={zoom.reset} />}
      <div className="mini-cols" role="group" aria-label="By hour">
        {rows.map((r, i) => {
          const inner = (
            <>
              <i
                className={i === peak ? "peak" : ""}
                style={{ height: `${Math.max(3, (r.value / max) * 100)}%` }}
              />
              <small>{i % every === 0 ? r.label : ""}</small>
            </>
          );
          return onPick ? (
            <button
              type="button"
              key={r.key}
              data-zoom=""
              title={`${r.label}: ${format(r.value)}`}
              aria-label={`${r.label}: ${format(r.value)}`}
              onClick={() => onPick(r.key)}
            >
              {inner}
            </button>
          ) : (
            <div key={r.key} title={`${r.label}: ${format(r.value)}`}>
              {inner}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Two bars per day (e.g. ad spend and sales), zoomable on the day axis. */
export function DualBars({
  rows: allRows,
}: {
  rows: { key: string; a: number; b: number; title: string }[];
}) {
  const zoom = useChartZoom<HTMLDivElement>(allRows.length);
  const rows = allRows.slice(zoom.start, zoom.end);
  const hi = Math.max(...rows.map((x) => Math.max(x.a, x.b)), 1);
  return (
    <div className="chart-zoomable" ref={zoom.ref} {...zoom.bind}>
      {zoom.zoomed && <ResetChip reset={zoom.reset} />}
      <div className="dual-bars">
        {rows.map((d) => (
          <div key={d.key} title={d.title}>
            <i style={{ height: `${(d.a / hi) * 100}%` }} />
            <i style={{ height: `${(d.b / hi) * 100}%` }} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Seven weekday cells, darker = stronger; the best one is marked. */
export function HeatStrip({
  cells,
  format,
}: {
  cells: { label: string; value: number | null }[];
  format: (n: number) => string;
}) {
  const vals = cells.map((c) => c.value ?? 0);
  const max = Math.max(...vals, 1);
  const best = vals.indexOf(Math.max(...vals));
  return (
    <div className="heat-strip" role="img" aria-label="Average by weekday">
      {cells.map((c, i) => (
        <div
          key={c.label}
          className={i === best && c.value != null ? "best" : ""}
          title={c.value == null ? c.label : `${c.label}: ${format(c.value)}`}
        >
          <i style={{ opacity: c.value == null ? 0.12 : 0.18 + 0.82 * (c.value / max) }} />
          <small>{c.label}</small>
          {i === best && c.value != null ? <b>best</b> : <b />}
        </div>
      ))}
    </div>
  );
}

/** One horizontal bar split into parts, with a dotted legend. */
export function StackBar({
  parts,
  format,
  compact = false,
}: {
  parts: { label: string; value: number; color: string }[];
  format: (n: number) => string;
  /** the bar only, no legend (used in lists) */
  compact?: boolean;
}) {
  const total = parts.reduce((s, p) => s + Math.max(0, p.value), 0);
  if (total <= 0) return null;
  return (
    <div className={`stack-bar ${compact ? "compact" : ""}`}>
      <div
        className="stack-track"
        role="img"
        aria-label={parts.map((p) => `${p.label} ${format(p.value)}`).join(", ")}
      >
        {parts.map((p) => (
          <span
            key={p.label}
            style={{ width: `${(Math.max(0, p.value) / total) * 100}%`, background: p.color }}
          />
        ))}
      </div>
      <div className="stack-legend" hidden={compact}>
        {parts.map((p) => (
          <span key={p.label}>
            <i style={{ background: p.color }} />
            {p.label} <b>{format(p.value)}</b>
          </span>
        ))}
      </div>
    </div>
  );
}

/** Two bars for the same thing from two sources, with the gap marked. b = null: that source is not live (muted bar + pill). */
export function BarPair({
  name,
  a,
  b,
  gap,
  bSource,
  format,
}: {
  name: string;
  a: { label: string; value: number };
  b: { label: string; value: number } | null;
  gap?: number | null;
  bSource?: FieldSource | undefined;
  format: (n: number) => string;
}) {
  const max = Math.max(a.value, b?.value ?? 0, 1);
  return (
    <div className="bar-pair">
      <span className="bp-name">{name}</span>
      <div className="bp-bars">
        <div title={`${a.label}: ${format(a.value)}`}>
          <i style={{ width: `${(a.value / max) * 100}%`, background: PINK }} />
          <small>{format(a.value)}</small>
        </div>
        <div className={b ? "" : "is-muted"} title={b ? `${b.label}: ${format(b.value)}` : ""}>
          <i
            style={{
              width: b ? `${(b.value / max) * 100}%` : "30%",
              background: b ? INK : undefined,
            }}
          />
          <small>{b ? format(b.value) : bSource ? <NotLivePill source={bSource} /> : "–"}</small>
        </div>
      </div>
      <em className={`bp-gap ${gap ? "bad" : ""}`}>
        {gap ? `${gap > 0 ? "+" : "−"}${format(Math.abs(gap))}` : ""}
      </em>
    </div>
  );
}

/** Bubbles whose area is the value (cities and other small sets). Tap one to open it. */
export function BubbleCloud({
  rows,
  format,
  onPick,
  max = 12,
}: {
  rows: { key: string; value: number }[];
  format: (n: number) => string;
  onPick?: (key: string) => void;
  max?: number;
}) {
  const top = rows.filter((r) => r.value > 0).slice(0, max);
  const hi = Math.max(...top.map((r) => r.value), 1);
  if (!top.length) return null;
  return (
    <div className="bubble-cloud">
      {top.map((r, i) => {
        const d = 48 + Math.sqrt(r.value / hi) * 64;
        const tone = i === 0 ? "pink" : i < 3 ? "green" : "ink";
        const inner = (
          <>
            <b>{format(r.value)}</b>
            <small>{r.key}</small>
          </>
        );
        return onPick ? (
          <button
            type="button"
            key={r.key}
            data-zoom=""
            className={`bubble b-${tone}`}
            style={{ width: d, height: d }}
            onClick={() => onPick(r.key)}
          >
            {inner}
          </button>
        ) : (
          <div key={r.key} className={`bubble b-${tone}`} style={{ width: d, height: d }}>
            {inner}
          </div>
        );
      })}
    </div>
  );
}

/** The records list, folded at the very bottom: a table is allowed here and nowhere else in a window. */
export function Records({
  title,
  count,
  children,
}: {
  title: string;
  count?: number | undefined;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`records-fold ${open ? "is-open" : ""}`}>
      <button
        type="button"
        className="records-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span>{title}</span>
        {count != null ? <b>{count}</b> : null}
        <ChevronDown className="records-chev" size={16} aria-hidden="true" />
      </button>
      {open ? <div className="records-body">{children}</div> : null}
    </div>
  );
}

/** The live visual's shape drawn grey, with the pill: used when the source is not connected. */
export function MutedShape({
  source,
  what,
  children,
}: {
  source: FieldSource | undefined;
  what?: string;
  children: ReactNode;
}) {
  return (
    <div className="muted-shape">
      <div className="muted-art" aria-hidden="true">
        {children}
      </div>
      <div className="muted-note">
        {source ? (
          <NotLivePill source={source} />
        ) : (
          <span className="chip not-live-chip">Not live</span>
        )}
        {what ? <small>{what}</small> : null}
      </div>
    </div>
  );
}

/** Grey placeholder bars, used inside MutedShape. */
export const GhostBars = ({ n = 12 }: { n?: number }) => (
  <div className="ghost-bars">
    {Array.from({ length: n }, (_, i) => (
      <i key={i} style={{ height: `${28 + ((i * 37) % 60)}%` }} />
    ))}
  </div>
);

/** Severity donut (urgent / watch) with the cards under it: icon, one line, one number, tap to open. */
export function AlertCards({
  alerts,
  onOpen,
}: {
  alerts: { id: string | number; severity: string; title: string; body: string; card: string }[];
  onOpen: (card: string) => void;
}) {
  const red = alerts.filter((a) => a.severity === "red").length;
  const rest = alerts.length - red;
  return (
    <>
      <div className="alert-summary">
        <Donut
          size={104}
          stroke={13}
          center={String(alerts.length)}
          sub="open"
          parts={[
            { value: red, color: "var(--bad-ink)", label: "Urgent" },
            { value: rest, color: AMBER, label: "Watch" },
          ]}
        />
        <ul className="share-legend">
          <li>
            <div className="legend-line">
              <i style={{ background: "var(--bad-ink)" }} />
              <span className="share-name">Urgent</span>
              <b>{red}</b>
            </div>
          </li>
          <li>
            <div className="legend-line">
              <i style={{ background: AMBER }} />
              <span className="share-name">Watch</span>
              <b>{rest}</b>
            </div>
          </li>
        </ul>
      </div>
      <div className="alert-grid">
        {alerts.map((a, i) => {
          const num = /\d[\d.,]*\s?(?:days?|pieces|orders|%|L|crore|lakh)?/.exec(a.body)?.[0];
          return (
            <button
              type="button"
              key={`${a.id}-${i}`}
              className={`alert-card ${a.severity === "red" ? "red" : ""}`}
              data-zoom=""
              onClick={() => onOpen(a.card)}
            >
              <span className="alert-icon">!</span>
              <span className="ac-text">
                <b>{a.title}</b>
                <small>{a.body}</small>
              </span>
              {num ? <em>{num.trim()}</em> : null}
            </button>
          );
        })}
      </div>
    </>
  );
}

export const COLOR = { ink: INK, pink: PINK, green: GREEN, amber: AMBER };
