// Charts that need a shape the portal did not have yet (calendar, bullet, treemap, funnel, scatter).
// Built on Nivo, with one theme so they look like the Recharts line and area charts: same fonts,
// same ink, same glass tooltip, same calm motion.
import type { CSSProperties, ReactNode } from "react";
import { ResponsiveBullet } from "@nivo/bullet";
import { ResponsiveTreeMap } from "@nivo/treemap";
import { ResponsiveScatterPlot } from "@nivo/scatterplot";
import { toast } from "sonner";
import { money } from "@/data/queries";
import { ResetChip, useChartZoom } from "./chart-zoom";

/** One colour per series, in the portal's own colours. */
export const CHART_COLORS = [
  "var(--primary)",
  "var(--saffron)",
  "var(--emerald)",
  "var(--indigo)",
  "var(--plum)",
  "#e8799f",
];

const INK = "var(--foreground)";
const MUTED = "var(--ink-soft)";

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
      fontSize: 12,
      borderRadius: "12px",
      border: "1px solid rgba(255, 255, 255, 0.9)",
      boxShadow: "0 10px 30px -10px rgba(35, 31, 32, 0.3)",
      padding: "9px 12px",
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

/** Weeks of a month, Monday first: each week has 7 slots holding the day number or null. 1 Dec 2026 is a Tuesday. */
export function monthGrid(year: number, month: number): (number | null)[][] {
  const first = (new Date(year, month - 1, 1).getDay() + 6) % 7;
  const count = new Date(year, month, 0).getDate();
  const slots: (number | null)[] = [
    ...Array.from({ length: first }, () => null),
    ...Array.from({ length: count }, (_, i) => i + 1),
  ];
  while (slots.length % 7) slots.push(null);
  const weeks: (number | null)[][] = [];
  for (let i = 0; i < slots.length; i += 7) weeks.push(slots.slice(i, i + 7));
  return weeks;
}
const CAL_SHADES = [
  "rgba(194, 24, 91, 0.14)",
  "rgba(194, 24, 91, 0.3)",
  "rgba(194, 24, 91, 0.5)",
  "rgba(194, 24, 91, 0.86)",
  "var(--primary)",
];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/**
 * The month as a real calendar (Mon-Sun columns, 1 to 28/29/30/31): days with sales are coloured by the amount,
 * today and the days after it stay grey until the month ends, and a past day with no saved report is pale with a dash.
 */
export function SalesCalendar({
  days,
  onPick,
}: {
  days: { date: string; value: number }[];
  onPick?: (date: string) => void;
}) {
  const last = days[days.length - 1];
  if (!last)
    return <p className="spark-empty">The calendar appears after the first day of numbers.</p>;
  const [year, month] = last.date.split("-").map(Number) as [number, number];
  const ym = last.date.slice(0, 7);
  const byDay = new Map(
    days.filter((d) => d.date.startsWith(ym)).map((d) => [Number(d.date.slice(8, 10)), d]),
  );
  const lastDay = Number(last.date.slice(8, 10));
  const values = [...byDay.values()];
  const max = Math.max(...values.map((d) => d.value), 1);
  const sorted = [...values].sort((a, b) => b.value - a.value);
  const best = sorted[0];
  const quiet = sorted[sorted.length - 1];
  const say = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" });
  const monthName = new Date(year, month - 1, 1).toLocaleDateString("en-GB", { month: "long" });
  return (
    <div className="calendar-wrap">
      <div
        className="month-cal"
        role="group"
        aria-label={`${monthName} ${year}: sales for each day. Darker means more money.`}
      >
        {WEEKDAYS.map((w) => (
          <b key={w} className="month-cal-head">
            {w}
          </b>
        ))}
        {monthGrid(year, month).flatMap((week, wi) =>
          week.map((day, di) => {
            if (day == null) return <span key={`${wi}-${di}`} className="month-cal-gap" />;
            const d = byDay.get(day);
            if (day > lastDay) {
              const when = new Date(year, month - 1, day).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
              });
              return (
                <button
                  type="button"
                  key={day}
                  className="month-cal-day future"
                  data-no-zoom=""
                  aria-label={`${when}: not yet`}
                  onClick={() =>
                    toast(`Uh-oh, this day hasn't happened yet. Check back on ${when}.`, {
                      duration: 3000,
                      dismissible: true,
                    })
                  }
                >
                  {day}
                </button>
              );
            }
            if (!d)
              return (
                <span key={day} className="month-cal-day missing" title="No report saved">
                  {day}
                </span>
              );
            const level = Math.min(4, Math.floor((d.value / max) * 5));
            const shade = CAL_SHADES[level]!;
            const dark = level >= 3;
            return (
              <button
                type="button"
                key={day}
                className={`month-cal-day has ${dark ? "dark" : ""}`}
                style={{ background: shade }}
                data-zoom=""
                title={`${say(d.date)} · ${money(d.value)}`}
                aria-label={`${say(d.date)} ${monthName}: ${money(d.value)}`}
                onClick={() => onPick?.(d.date)}
              >
                {day}
              </button>
            );
          }),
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
          {CAL_SHADES.map((c) => (
            <i key={c} style={{ background: c }} />
          ))}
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
  const max = Math.max(...row.ranges, ...row.measures, ...(row.markers ?? []));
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

/** Light pastel tones of the dashboard (ink text on them is far above 4.5:1). */
const TREE_FILLS = ["#f6cddd", "#d2e8df", "#f4e2b8", "#d6d9f0", "#e4d4ee", "#f5d5cf"];
const TREE_INK = "#231f20";
/** One soft colour for every collection line (about 7:1 on every fill above). */
const TREE_SUB = "#4d3f47";
const TREE_LINE = 14;

/** Cut a name to the room it has: at most `lines` lines of `chars` letters, the last one ends with "…". */
export function wrapName(name: string, chars: number, lines: number): string[] {
  if (chars < 4 || lines < 1) return [];
  const words = name.split(/\s+/).filter(Boolean);
  const out: string[] = [];
  let cur = "";
  let i = 0;
  for (; i < words.length; i++) {
    const w = words[i]!;
    const next = cur ? `${cur} ${w}` : w;
    if (next.length <= chars) cur = next;
    else if (!cur) {
      cur = w.slice(0, chars); // one very long word
      i++;
      break;
    } else {
      if (out.length + 1 >= lines) break;
      out.push(cur);
      cur = w;
    }
  }
  const rest = i < words.length || cur.length > chars;
  if (cur) out.push(rest ? `${cur.slice(0, Math.max(1, chars - 1)).trimEnd()}…` : cur);
  return out.slice(0, lines);
}

/** What a block says, from the room it has: pieces only when small; name, pieces and collection when large. */
export function treeLines(
  box: { w: number; h: number },
  name: string,
  value: string,
  sub: string | undefined,
): { text: string; kind: "name" | "value" | "sub" }[] {
  const avail = Math.floor((box.h - 8) / TREE_LINE);
  const chars = Math.floor((box.w - 14) / 6.4);
  if (avail < 1 || chars < 3 || box.w < 34) return [];
  const fits = (t: string) => t.length <= chars;
  const valueLine = fits(value) ? value : "";
  if (avail === 1) return valueLine ? [{ text: valueLine, kind: "value" }] : [];
  const nameLines = wrapName(name, chars, avail >= 4 ? 2 : 1);
  const out: { text: string; kind: "name" | "value" | "sub" }[] = nameLines.map((text) => ({
    text,
    kind: "name",
  }));
  if (valueLine) out.push({ text: valueLine, kind: "value" });
  if (sub && avail >= 3 && out.length < avail) {
    const [t] = wrapName(sub, chars, 1);
    if (t) out.push({ text: t, kind: "sub" });
  }
  return out.slice(0, avail);
}

type TreeDatum = { id: string; value: number; label: string; sub: string };

/** Where the value is: the bigger the block, the more sold sits in it. */
export function ValueTree({
  items,
  onPick,
  inner = false,
  unit = "money",
}: {
  items: { id: string; value: number; label?: string; sub?: string | null | undefined }[];
  onPick?: (id: string) => void;
  /** inside an open window: the deeper layer slides in, no new zoom */
  inner?: boolean;
  /** money = Rs, pieces = a count of pieces */
  unit?: "money" | "pieces";
}) {
  const say = (v: number) =>
    unit === "pieces"
      ? `${Math.round(v).toLocaleString("en-PK")} ${v === 1 ? "piece" : "pieces"}`
      : money(v);
  if (!items.length) return <p className="spark-empty">Nothing sold in this period yet.</p>;
  const data = {
    id: "all",
    children: items.map((i) => ({
      id: i.id,
      value: i.value,
      label: i.label ?? i.id,
      sub: i.sub ?? "",
    })),
  };
  return (
    <div className="nivo-box tree-box" {...(inner ? { "data-inner": "" } : { "data-zoom": "" })}>
      <ResponsiveTreeMap<TreeDatum & { children?: never }>
        data={data as never}
        identity="id"
        value="value"
        tile="squarify"
        leavesOnly
        innerPadding={3}
        outerPadding={0}
        margin={{ top: 2, right: 2, bottom: 2, left: 2 }}
        enableLabel={false}
        valueFormat={(v) => say(Number(v))}
        colors={TREE_FILLS}
        borderWidth={0}
        theme={CHART_THEME}
        {...MOTION}
        onClick={(node) => {
          const id = String(node.id);
          if (onPick && id !== "all") onPick(id);
        }}
        nodeComponent={({ node }) => {
          if (!node.isLeaf) return null;
          const lines = treeLines(
            { w: node.width, h: node.height },
            String(node.data.label ?? node.id),
            say(node.value),
            node.data.sub ? String(node.data.sub) : undefined,
          );
          const gid = String(node.id).replace(/\W+/g, "");
          return (
            <g
              {...(inner ? { "data-inner": "" } : { "data-zoom": "" })}
              transform={`translate(${node.x},${node.y})`}
              onClick={node.onClick}
              onMouseEnter={node.onMouseEnter}
              onMouseMove={node.onMouseMove}
              onMouseLeave={node.onMouseLeave}
              style={{ cursor: onPick ? "pointer" : "default" }}
            >
              <defs>
                <linearGradient id={`tg-${gid}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="#fff" stopOpacity="0.5" />
                  <stop offset="0.55" stopColor="#fff" stopOpacity="0.08" />
                  <stop offset="1" stopColor="#fff" stopOpacity="0" />
                </linearGradient>
              </defs>
              <rect width={node.width} height={node.height} rx={10} style={{ fill: node.color }} />
              <rect
                width={node.width}
                height={node.height}
                rx={10}
                fill={`url(#tg-${gid})`}
                style={{ pointerEvents: "none" }}
              />
              <rect
                x={0.5}
                y={0.5}
                width={Math.max(0, node.width - 1)}
                height={Math.max(0, node.height - 1)}
                rx={9.5}
                fill="none"
                stroke="rgba(255,255,255,0.95)"
                style={{ pointerEvents: "none" }}
              />
              {lines.map((l, k) => (
                <text
                  key={k}
                  x={7}
                  y={6 + (k + 1) * TREE_LINE - 3}
                  fill={l.kind === "sub" ? TREE_SUB : TREE_INK}
                  fontSize={l.kind === "name" ? 11 : 10.5}
                  fontWeight={l.kind === "value" ? 600 : 500}
                  style={{ pointerEvents: "none" }}
                >
                  {l.text}
                </text>
              ))}
            </g>
          );
        }}
        tooltip={({ node }) => (
          <div className="chart-tooltip">
            <strong>{String(node.data.label ?? node.id)}</strong>
            <span>{say(Number(node.value))}</span>
            {node.data.sub ? <span>{String(node.data.sub)}</span> : null}
          </div>
        )}
      />
    </div>
  );
}

export type FunnelStep = { id: string; label: string; value: number };

/**
 * The funnel's steps from the order journey: Placed, then packed, dispatched, delivered when they are live.
 * Two steps with the same count (Shopify has no separate "packed") become one step named after both.
 */
export function funnelSteps(j: {
  orders: number;
  steps: { key: string; label: string; count: number | null }[];
}): FunnelStep[] {
  const out: FunnelStep[] = [{ id: "placed", label: "Placed", value: j.orders }];
  for (const s of j.steps) {
    if (!["packed", "dispatched", "delivered"].includes(s.key) || s.count == null) continue;
    const prev = out[out.length - 1]!;
    if (prev.value === s.count) prev.label = `${prev.label} · ${s.label}`;
    else out.push({ id: s.key, label: s.label, value: s.count });
  }
  return out;
}

/** Pastel tones, one per step: the same glass material as the cards (no blur, soft rim, no hard edges). */
const FUNNEL_TONES = ["var(--primary)", "var(--saffron)", "var(--emerald)", "var(--plum)"];

/**
 * Orders step by step as a real funnel: each step narrower than the one above, the sloped sides join one step to the next,
 * wide at the top and narrow at the bottom, centred. Each step can be tapped.
 */
export function OrderFunnel({
  steps,
  unit = " orders",
  onPick,
  inner = false,
}: {
  steps: FunnelStep[];
  /** the word after each number inside the funnel (empty = number only) */
  unit?: string;
  onPick?: (id: string) => void;
  /** inside an open window: the deeper layer slides in, no new zoom */
  inner?: boolean;
}) {
  if (steps.length < 2)
    return <p className="spark-empty">The funnel appears once the steps are connected.</p>;
  const top = Math.max(...steps.map((s) => s.value), 1);
  // width of each step's top edge (0..1); the next step's top edge is this step's bottom edge, so the sides join
  const widths = steps.map((s, i) => Math.min(1 - i * 0.02, Math.max(0.5, s.value / top)));
  const tops = widths.map((w, i) => (i === 0 ? 1 : Math.min(widths[i - 1]!, w)));
  const last = tops[tops.length - 1]! * 0.86;
  return (
    <div className="funnel-glass" role="list">
      {steps.map((s, i) => {
        const upper = tops[i]!;
        const lower = i + 1 < steps.length ? tops[i + 1]! : last;
        const a = ((1 - upper) / 2) * 100;
        const b = ((1 - lower) / 2) * 100;
        const style = {
          "--tone": FUNNEL_TONES[i % FUNNEL_TONES.length],
          clipPath: `polygon(${a}% 0, ${100 - a}% 0, ${100 - b}% 100%, ${b}% 100%)`,
        } as CSSProperties;
        const drop =
          i > 0 && steps[i - 1]!.value > 0
            ? Math.round((1 - s.value / steps[i - 1]!.value) * 100)
            : 0;
        const body = (
          <span className="funnel-text">
            <span className="funnel-name">{s.label}</span>
            <strong>
              {s.value.toLocaleString("en-PK")}
              {unit ? <small>{unit}</small> : null}
            </strong>
            {drop > 0 && <small className="funnel-drop">−{drop}% from the step above</small>}
          </span>
        );
        return (
          <div className="funnel-row" role="listitem" key={s.id}>
            {onPick ? (
              <button
                type="button"
                className="funnel-step"
                style={style}
                {...(inner ? { "data-inner": "" } : { "data-zoom": "" })}
                aria-label={`${s.label}: ${s.value.toLocaleString("en-PK")}`}
                onClick={() => onPick(s.id)}
              >
                {body}
              </button>
            ) : (
              <div className="funnel-step" style={style}>
                {body}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** Price against pieces sold: are the dearer collections moving? */
export function PriceScatter({
  rows,
  onPick,
}: {
  rows: { name: string; price: number; sold: number }[];
  onPick?: (name: string) => void;
}) {
  if (rows.length < 2)
    return <p className="spark-empty">The comparison appears with two or more collections.</p>;
  const data = [
    {
      id: "collections",
      data: rows.map((r) => ({ x: r.price, y: r.sold, name: r.name })),
    },
  ];
  const format = (v: number) => v.toLocaleString("en-PK");
  return (
    <div className="nivo-box scatter-box" data-zoom="">
      <ResponsiveScatterPlot
        data={data}
        margin={{ top: 16, right: 20, bottom: 44, left: 48 }}
        xScale={{ type: "linear", min: 0, max: "auto" }}
        yScale={{ type: "linear", min: 0, max: "auto" }}
        nodeSize={12}
        colors={["var(--primary)"]}
        axisBottom={{
          legend: "Price, Rs",
          legendPosition: "middle",
          legendOffset: 34,
          tickValues: 4,
          format: (v: number) => `${Math.round(v / 1000)}k`,
        }}
        axisLeft={{
          legend: "Sold",
          legendPosition: "middle",
          legendOffset: -40,
          tickValues: 5,
        }}
        enableGridX={false}
        onClick={(node) => {
          const d = node.data as unknown as { name?: string };
          if (onPick && d.name) onPick(d.name);
        }}
        theme={CHART_THEME}
        {...MOTION}
        tooltip={({ node }) => {
          const d = node.data as unknown as { name?: string };
          return (
            <div className="chart-tooltip">
              <strong>{d.name ?? "Collection"}</strong>
              <span>
                Rs {format(Number(node.data.x))} · {format(Number(node.data.y))} sold
              </span>
            </div>
          );
        }}
      />
    </div>
  );
}

/** The legend and the small print that sits under a chart. */
export function ChartNote({ children }: { children: ReactNode }) {
  return <Note>{children}</Note>;
}
