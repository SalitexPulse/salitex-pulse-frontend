// Charts that need a shape the portal did not have yet (calendar, bullet, treemap, funnel, scatter).
// Built on Nivo, with one theme so they look like the Recharts line and area charts: same fonts,
// same ink, same glass tooltip, same calm motion.
import type { CSSProperties, ReactNode } from "react";
import { ResponsiveBullet } from "@nivo/bullet";
import { ResponsiveTreeMap } from "@nivo/treemap";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, Tooltip } from "recharts";
import { money } from "@/data/queries";
import { Tip } from "./tip";

/** One colour per series, in the portal's own colours. */
export const CHART_COLORS = [
  "var(--primary)",
  "var(--saffron)",
  "var(--emerald)",
  "var(--indigo)",
  "var(--plum)",
  "#e8799f",
];

const INK = "var(--ink-soft)";
const MUTED = "var(--muted-foreground)";

/** Fonts, ink and tooltip: the same words and the same glass box the Recharts tooltips use. */
const CHART_THEME = {
  text: {
    fontFamily: "var(--font-sans)",
    fontSize: 11,
    fill: INK,
  },
  axis: {
    domain: { line: { stroke: "var(--border)", strokeWidth: 1 } },
    ticks: {
      line: { stroke: "transparent" },
      text: { fill: MUTED, fontSize: 10 },
    },
    legend: { text: { fill: INK, fontSize: 11 } },
  },
  grid: {
    line: { stroke: "var(--border)", strokeWidth: 1 },
  },
  legends: {
    text: { fill: INK, fontSize: 11 },
  },
  tooltip: {
    container: {
      background: "rgba(255, 255, 255, 0.95)",
      color: "var(--foreground)",
      fontSize: 11.5,
      lineHeight: 1.35,
      borderRadius: "10px",
      border: "1px solid rgba(255, 255, 255, 0.9)",
      boxShadow: "0 10px 30px -10px rgba(35, 31, 32, 0.3)",
      padding: "6px 9px",
      maxWidth: 210,
      fontFamily: "var(--font-sans)",
    },
  },
  crosshair: {
    line: { stroke: "var(--border)", strokeWidth: 1 },
  },
};

const MOTION = { motionConfig: "gentle" } as const;

/** The small print under a chart, in the portal's own words. */
function Note({ children }: { children: ReactNode }) {
  return <p className="chart-note">{children}</p>;
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const isoOf = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** "3.2L" for 3,20,000: short enough for a calendar square. */
const lakh = (v: number) => {
  const l = v / 1e5;
  return `${l >= 10 ? Math.round(l) : l.toFixed(1)}L`;
};

/**
 * A real month grid for the sales glance: Monday to Sunday, one square per day, the last 30 days shown.
 * Darker square = more money. Every day can be opened; the side keeps the best and the quietest day.
 */
export function SalesCalendar({
  days,
  onPick,
  weeks = false,
}: {
  days: { date: string; value: number }[];
  onPick?: (date: string) => void;
  /** show the total of each week under the grid (used in the calendar view) */
  weeks?: boolean;
}) {
  if (days.length < 7) return <p className="spark-empty">The calendar appears after a week of numbers.</p>;
  const shown = days.slice(-30); // the full 30-day window, ending on the latest day
  const from = shown[0]!.date;
  const to = shown[shown.length - 1]!.date;
  const sorted = [...shown].sort((a, b) => b.value - a.value);
  const best = sorted[0];
  const quiet = sorted[sorted.length - 1];
  const max = Math.max(...shown.map((d) => d.value), 1);
  const min = Math.min(...shown.map((d) => d.value));
  const shade = (v: number) =>
    max === min ? 2 : Math.min(4, Math.max(0, Math.round(((v - min) / (max - min)) * 4)));
  const byDate = new Map(shown.map((d) => [d.date, d.value]));
  const first = new Date(`${from}T12:00:00`);
  const last = new Date(`${to}T12:00:00`);
  const start = new Date(first);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // the Monday of the first week
  const cells: string[] = [];
  for (const d = new Date(start); cells.length < 42; d.setDate(d.getDate() + 1)) {
    cells.push(isoOf(d));
    if (d >= last && d.getDay() === 0) break; // Sunday of the last week
  }
  const rows: string[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  const say = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" });
  const long = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  const month = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { month: "long" });
  const title = month(from) === month(to) ? month(to) : `${month(from)} – ${month(to)}`;
  return (
    <div className="calendar-wrap">
      <div className="cal-month">
        <div className="cal-top">
          <strong>{title}</strong>
          <span>{shown.length === 30 ? "last 30 days" : `${shown.length} days`}</span>
        </div>
        <div
          className="cal-grid"
          role="group"
          aria-label={`Sales by day from ${long(from)} to ${long(to)}. Darker square means more money.`}
        >
          {WEEKDAYS.map((w) => (
            <span key={w} className="cal-wd" aria-hidden="true">
              {w}
            </span>
          ))}
          {rows.flatMap((row, ri) =>
            row.map((iso, ci) => {
              const v = byDate.get(iso);
              if (v == null) {
                return <span key={iso} className="cal-day cal-out" aria-hidden="true" />;
              }
              const s = shade(v);
              const face = (
                <span className={`cal-cell s${s}`}>
                  {Number(iso.slice(8))}
                  <small>{lakh(v)}</small>
                </span>
              );
              if (!onPick) {
                return (
                  <span key={iso} className="cal-day" role="img" aria-label={`${long(iso)}: ${money(v)}`}>
                    {face}
                  </span>
                );
              }
              const align = ci <= 1 ? "left" : ci >= 5 ? "right" : "center";
              return (
                <Tip
                  key={iso}
                  focusable={false}
                  align={align}
                  side={ri === 0 ? "bottom" : "top"}
                  label={
                    <>
                      <strong>{long(iso)}</strong>
                      <span>{money(v)}</span>
                    </>
                  }
                >
                  <button
                    type="button"
                    className="cal-day"
                    aria-label={`${long(iso)}: ${money(v)}. Open this day.`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onPick(iso);
                    }}
                  >
                    {face}
                  </button>
                </Tip>
              );
            }),
          )}
        </div>
        {weeks && (
          <ul className="cal-weeks">
            {rows.map((row, ri) => {
              const days = row.filter((iso) => byDate.has(iso));
              const total = days.reduce((sum, iso) => sum + (byDate.get(iso) ?? 0), 0);
              if (!days.length || !total) return null;
              return (
                <li key={ri}>
                  <span>Week of {say(days[0]!)}</span>
                  <strong>{money(total)}</strong>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <div className="calendar-side">
        {best && (
          <p>
            <small>Best day</small>
            <strong>{money(best.value)}</strong>
            <span>{say(best.date)}</span>
          </p>
        )}
        {quiet && quiet !== best && (
          <p>
            <small>Quietest day</small>
            <strong>{money(quiet.value)}</strong>
            <span>{say(quiet.date)}</span>
          </p>
        )}
        <div className="cal-key" aria-hidden="true">
          <span>less</span>
          <i className="s0" />
          <i className="s1" />
          <i className="s2" />
          <i className="s3" />
          <i className="s4" />
          <span>more</span>
        </div>
      </div>
    </div>
  );
}

export type BulletRow = {
  id: string;
  title: string;
  ranges: number[];
  measures: number[];
  markers?: number[];
  /** the unit said after the number in the tooltip */
  unit?: string;
};

/**
 * One comparison: the soft bands are the healthy range, the bar is now, the line is the goal.
 * One chart per number, because Rs and % do not belong on one scale.
 */
export function TargetBullet({ row }: { row: BulletRow }) {
  const fmt = (v: number) =>
    row.unit === "Rs" ? money(v) : `${(Math.round(v * 10) / 10).toFixed(1)}%`;
  const now = row.measures[0] ?? 0;
  const goal = row.ranges[row.ranges.length - 1];
  const max = Math.max(
    ...row.ranges,
    ...row.measures,
    ...(row.markers ?? []),
  );
  return (
    <div className="target-bullet">
      <div className="target-head">
        <span>{row.title}</span>
        <strong>{fmt(now)}</strong>
        {goal != null && <small>{row.unit === "Rs" ? `goal ${fmt(goal)}` : `goal ${goal}%`}</small>}
      </div>
      <div
        className="nivo-box bullet-box"
        role="img"
        aria-label={`${row.title}: ${fmt(now)}${
          row.markers?.[0] != null ? `, forecast ${fmt(row.markers[0])}` : ""
        }`}
      >
        <ResponsiveBullet
          data={[
            {
              id: row.title,
              ranges: row.ranges,
              measures: row.measures,
              markers: row.markers ?? [],
            },
          ]}
          rangeColors={[
            "rgba(30, 107, 88, 0.14)",
            "rgba(201, 138, 12, 0.16)",
            "rgba(194, 24, 91, 0.12)",
          ]}
          measureColors={["var(--primary)"]}
          markerColors={["var(--ink-soft)"]}
          maxValue={max * 1.1}
          margin={{ top: 6, right: 8, bottom: 6, left: 0 }}
          spacing={6}
          markerSize={2}
          titlePosition="after"
          titleOffsetX={6}
          titleAlign="start"
          theme={CHART_THEME}
          {...MOTION}
          tooltip={({ v0, v1 }) => (
            <div className="chart-tooltip">
              <strong>{row.title}</strong>
              <span>
                {fmt(v0)}
                {v1 != null && v1 !== v0 ? ` · forecast ${fmt(v1)}` : ""}
              </span>
            </div>
          )}
        />
      </div>
    </div>
  );
}

/** A label only where the block can hold it: Nivo cuts the words at the block edge. */
function treeLabel(node: { id: string | number; width?: number; height?: number }): string {
  const name = String(node.id);
  const need = name.length * 6.6 + 8;
  if ((node.width ?? 0) < need || (node.height ?? 0) < 20) return "";
  return name;
}

/** Where the value is: the bigger the block, the more money sits in it. */
export function ValueTree({
  items,
  onPick,
}: {
  items: { id: string; value: number; extra?: string }[];
  onPick?: (id: string) => void;
}) {
  const data = {
    id: "all",
    children: items.map((i) => ({ id: i.id, value: i.value, extra: i.extra ?? "" })),
  };
  return (
    <div className="nivo-box tree-box">
      <ResponsiveTreeMap
        data={data}
        identity="id"
        label={treeLabel}
        value="value"
        tile="squarify"
        leavesOnly
        innerPadding={3}
        outerPadding={0}
        margin={{ top: 2, right: 2, bottom: 2, left: 2 }}
        labelSkipSize={54}
        labelTextColor="#fff"
        valueFormat={(v) => money(v)}
        colors={CHART_COLORS}
        borderWidth={0}
        theme={CHART_THEME}
        {...MOTION}
        onClick={(node) => {
          const id = String(node.id);
          if (onPick && id !== "all") onPick(id);
        }}
        tooltip={({ node }) => (
          <div className="chart-tooltip">
            <strong>{String(node.id)}</strong>
            <span>{money(Number(node.value))}</span>
          </div>
        )}
      />
    </div>
  );
}

/**
 * Orders step by step: how many reach each stage.
 * Frosted glass bands stacked top to bottom, widest at the top; each band opens a short
 * rich tip on hover or keyboard focus, and a soft coloured glow sits behind the glass.
 */
export function OrderFunnel({ steps }: { steps: { id: string; label: string; value: number }[] }) {
  if (steps.length < 2) return <p className="spark-empty">The funnel appears once the steps are connected.</p>;
  const top = Math.max(...steps.map((s) => s.value), 1);
  const first = steps[0]?.value ?? 0;
  const fmt = (v: number) => v.toLocaleString("en-PK");
  // band width in % of the card: the top step is the widest, a smaller step is narrower
  const widthOf = (v: number) => 34 + 50 * Math.max(0, Math.min(1, v / top));
  const bands = steps.map((s, i) => {
    const wTop = widthOf(s.value);
    const wBot = i === steps.length - 1 ? Math.max(26, wTop * 0.82) : widthOf(steps[i + 1]?.value ?? 0);
    const clip = `polygon(${(50 - wTop / 2).toFixed(2)}% 0, ${(50 + wTop / 2).toFixed(2)}% 0, ${(50 + wBot / 2).toFixed(2)}% 100%, ${(50 - wBot / 2).toFixed(2)}% 100%)`;
    return {
      ...s,
      clip,
      color: CHART_COLORS[i % CHART_COLORS.length] ?? "var(--emerald)",
      share: first > 0 ? Math.round((s.value / first) * 100) : null,
    };
  });
  return (
    <div
      className="funnel-box funnel-glass"
      role="group"
      aria-label={`Order funnel: ${bands.map((b) => `${b.label} ${fmt(b.value)} orders`).join(", ")}`}
    >
      <div className="funnel-glow" aria-hidden="true" />
      {bands.map((b, i) => (
        <div className="funnel-row" key={b.id}>
          <span className="funnel-rim" style={{ clipPath: b.clip }} aria-hidden="true" />
          <Tip
            className="funnel-tipwrap"
            size="rich"
            focusable={false}
            side={i === bands.length - 1 ? "top" : "bottom"}
            label={
              <>
                <strong>{b.label}</strong>
                <span>
                  {fmt(b.value)} orders
                  {b.share != null ? ` · ${b.share}% of ${steps[0]!.label.toLowerCase()}` : ""}
                </span>
                <span>
                  Step {i + 1} of {bands.length}
                </span>
              </>
            }
          >
            <button
              type="button"
              className="funnel-layer"
              style={{ clipPath: b.clip, "--c": b.color } as CSSProperties}
              aria-label={`${b.label}: ${fmt(b.value)} orders${
                b.share != null ? `, ${b.share}% of the first step` : ""
              }`}
            >
              <span className="funnel-label">{b.label}</span>
              <strong className="funnel-value">{fmt(b.value)}</strong>
              <small>orders</small>
            </button>
          </Tip>
        </div>
      ))}
    </div>
  );
}

type ScatterDatum = { name: string; price: number; sold: number };
function ScatterTip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload?: ScatterDatum }>;
}) {
  const p = payload?.[0]?.payload;
  if (!active || !p) return null;
  const format = (v: number) => v.toLocaleString("en-PK");
  return (
    <div className="chart-tooltip">
      <strong>{p.name}</strong>
      <span>
        Rs {format(p.price)} · {format(p.sold)} sold
      </span>
    </div>
  );
}

/**
 * Price against pieces sold: one dot per collection, joined with a line from the lowest
 * price to the highest, so the trend is easy to follow. A tap on a dot opens that collection.
 */
export function PriceScatter({
  rows,
  onPick,
}: {
  rows: { name: string; price: number; sold: number }[];
  onPick?: (name: string) => void;
}) {
  if (rows.length < 2) return <p className="spark-empty">The comparison appears with two or more collections.</p>;
  const data = [...rows].sort((a, b) => a.price - b.price || b.sold - a.sold);
  const format = (v: number) => v.toLocaleString("en-PK");
  return (
    <div
      className="scatter-box"
      role="img"
      aria-label={`Price against pieces sold for ${data.length} collections, joined from the lowest price to the highest: ${data
        .map((d) => `${d.name} Rs ${format(d.price)}, ${format(d.sold)} sold`)
        .join("; ")}. Tap a point to open the collection.`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 14, right: 16, bottom: 30, left: 0 }}
          onClick={(next: { activeTooltipIndex?: number }) => {
            const i = next?.activeTooltipIndex;
            const pick = i == null ? undefined : data[i];
            if (pick && onPick) onPick(pick.name);
          }}
        >
          <XAxis
            dataKey="price"
            type="number"
            domain={[0, "auto"]}
            axisLine={{ stroke: "var(--border)" }}
            tickLine={false}
            tickCount={4}
            tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
            tickFormatter={(v: number) => `${Math.round(v / 1000)}k`}
            label={{
              value: "Price, Rs",
              position: "insideBottom",
              offset: -14,
              fontSize: 10,
              fill: "var(--muted-foreground)",
            }}
          />
          <YAxis
            dataKey="sold"
            type="number"
            domain={[0, "auto"]}
            width={40}
            axisLine={false}
            tickLine={false}
            tickCount={5}
            tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
            label={{
              value: "Sold",
              angle: -90,
              position: "insideLeft",
              offset: 10,
              fontSize: 10,
              fill: "var(--muted-foreground)",
            }}
          />
          <Tooltip
            content={<ScatterTip />}
            cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
            allowEscapeViewBox={{ x: false, y: false }}
            wrapperStyle={{ outline: "none", maxWidth: 210, pointerEvents: "none", zIndex: 4 }}
          />
          <Line
            type="monotone"
            dataKey="sold"
            stroke="var(--primary)"
            strokeWidth={1.75}
            dot={{ r: 4.5, fill: "var(--primary)", stroke: "#fff", strokeWidth: 2 }}
            activeDot={{ r: 6, fill: "var(--primary)", stroke: "#fff", strokeWidth: 2 }}
            animationDuration={800}
            animationEasing="ease-out"
            style={{ cursor: "pointer" }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export type PiePart = { name: string; sold: number; color: string };

/** Point on a circle: angle 0 is the top, and it grows clockwise. */
function piePoint(cx: number, cy: number, r: number, a: number) {
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)] as const;
}
function pieArc(cx: number, cy: number, r: number, from: number, to: number) {
  const [x1, y1] = piePoint(cx, cy, r, from);
  const [x2, y2] = piePoint(cx, cy, r, to);
  const large = to - from > Math.PI ? 1 : 0;
  return `M${cx} ${cy}L${x1.toFixed(2)} ${y1.toFixed(2)}A${r} ${r} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}Z`;
}

/**
 * A real pie: one slice per collection, sized by pieces sold.
 * A slice can be pulled out of the pie (the cut pie in the details modal), and a click on a slice picks it.
 */
export function CollectionPie({
  parts,
  total,
  active,
  onPick,
  size = 196,
}: {
  parts: PiePart[];
  total: number;
  /** the slice that sits pulled out of the pie; null or missing = all slices in place */
  active?: string | null;
  /** a slice you can pick ("Other" is left out: it is many collections, not one) */
  onPick?: (name: string) => void;
  size?: number;
}) {
  const r = 92;
  let acc = 0;
  const slices = parts.map((p) => {
    const share = total > 0 ? Math.max(0, p.sold) / total : 0;
    const from = acc * Math.PI * 2;
    acc += share;
    const to = acc * Math.PI * 2;
    return { ...p, share, from, to, mid: (from + to) / 2 };
  });
  return (
    <div className="pie-wrap" style={{ width: size, height: size }}>
      <svg
        viewBox="-20 -20 240 240"
        width={size}
        height={size}
        role="group"
        aria-label={slices
          .map((s) => `${s.name} ${Math.round(s.share * 100)}%`)
          .join(", ")}
      >
        {slices.map((s) => {
          const can = !!onPick && s.name !== "Other";
          const pulled = active === s.name;
          const shift = pulled ? 12 : 0;
          const d =
            s.share >= 0.9999
              ? `M100 8A92 92 0 1 1 99.9 8Z`
              : pieArc(100, 100, r, s.from, s.to);
          return (
            <path
              key={s.name}
              d={d}
              fill={s.color}
              className={`pie-slice ${pulled ? "out" : ""} ${can ? "can" : ""}`}
              style={{
                transform: `translate(${(Math.sin(s.mid) * shift).toFixed(2)}px, ${(-Math.cos(s.mid) * shift).toFixed(2)}px)`,
              }}
              tabIndex={can ? 0 : undefined}
              role={can ? "button" : undefined}
              aria-label={
                can
                  ? `${s.name}: ${Math.round(s.share * 100)}% of pieces sold. Open details.`
                  : `${s.name}: ${Math.round(s.share * 100)}%`
              }
              onClick={can ? () => onPick?.(s.name) : undefined}
              onKeyDown={
                can
                  ? (e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onPick?.(s.name);
                      }
                    }
                  : undefined
              }
            >
              <title>{`${s.name}: ${Math.round(s.share * 100)}%`}</title>
            </path>
          );
        })}
      </svg>
    </div>
  );
}

/** The legend and the small print that sits under a chart. */
export function ChartNote({ children }: { children: ReactNode }) {
  return <Note>{children}</Note>;
}
