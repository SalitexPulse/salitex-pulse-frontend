// Charts that need a shape the portal did not have yet (calendar, bullet, treemap, funnel, scatter).
// Built on Nivo, with one theme so they look like the Recharts line and area charts: same fonts,
// same ink, same glass tooltip, same calm motion.
import type { ReactNode } from "react";
import { ResponsiveTimeRange } from "@nivo/calendar";
import { ResponsiveBullet } from "@nivo/bullet";
import { ResponsiveTreeMap } from "@nivo/treemap";
import { ResponsiveFunnel } from "@nivo/funnel";
import { ResponsiveScatterPlot } from "@nivo/scatterplot";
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

/** A run of days, one square each: strong days are dark, quiet days are pale. */
export function SalesCalendar({ days: allDays }: { days: { date: string; value: number }[] }) {
  const zoom = useChartZoom<HTMLDivElement>(allDays.length, 7);
  const days = allDays.slice(zoom.start, zoom.end);
  if (days.length < 7)
    return <p className="spark-empty">The calendar appears after a week of numbers.</p>;
  const from = days[0]!.date;
  const to = days[days.length - 1]!.date;
  const sorted = [...days].sort((a, b) => b.value - a.value);
  const best = sorted[0];
  const quiet = sorted[sorted.length - 1];
  const say = (iso: string) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric" });
  return (
    <div className="calendar-wrap chart-zoomable" ref={zoom.ref} {...zoom.bind}>
      {zoom.zoomed && <ResetChip reset={zoom.reset} />}
      <div
        className="nivo-box calendar-box"
        role="img"
        aria-label={`Sales for each day from ${from} to ${to}. Darker means more money.`}
      >
        <ResponsiveTimeRange
          data={days.map((d) => ({ day: d.date, value: d.value }))}
          from={from}
          to={to}
          colors={[
            "rgba(194, 24, 91, 0.12)",
            "rgba(194, 24, 91, 0.3)",
            "rgba(194, 24, 91, 0.5)",
            "rgba(194, 24, 91, 0.72)",
            "var(--primary)",
          ]}
          emptyColor="rgba(35, 31, 32, 0.06)"
          margin={{ top: 4, right: 4, bottom: 4, left: 64 }}
          dayRadius={3}
          weekdayLegendOffset={32}
          weekdayTicks={[1, 3, 5]}
          weekdays={["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]}
          valueFormat={(v) => money(v)}
          theme={CHART_THEME}
          {...MOTION}
          tooltip={({ day, value }) => (
            <div className="chart-tooltip">
              <strong>
                {new Date(`${day}T12:00:00`).toLocaleDateString("en-GB", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                })}
              </strong>
              <span>{value}</span>
            </div>
          )}
        />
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
          <i style={{ background: "rgba(194, 24, 91, 0.12)" }} />
          <i style={{ background: "rgba(194, 24, 91, 0.3)" }} />
          <i style={{ background: "rgba(194, 24, 91, 0.5)" }} />
          <i style={{ background: "rgba(194, 24, 91, 0.72)" }} />
          <i style={{ background: "var(--primary)" }} />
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
  inner = false,
}: {
  items: { id: string; value: number; extra?: string }[];
  onPick?: (id: string) => void;
  /** inside an open window: the deeper layer slides in, no new zoom */
  inner?: boolean;
}) {
  const data = {
    id: "all",
    children: items.map((i) => ({ id: i.id, value: i.value, extra: i.extra ?? "" })),
  };
  return (
    <div className="nivo-box tree-box" {...(inner ? { "data-inner": "" } : { "data-zoom": "" })}>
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

/** Orders step by step: how many reach each stage. */
export function OrderFunnel({
  steps,
  unit = " orders",
}: {
  steps: { id: string; label: string; value: number }[];
  /** the word after each number inside the funnel (empty = number only) */
  unit?: string;
}) {
  if (steps.length < 2)
    return <p className="spark-empty">The funnel appears once the steps are connected.</p>;
  return (
    <div className="nivo-box funnel-box">
      <ResponsiveFunnel
        data={steps}
        margin={{ top: 4, right: 60, bottom: 4, left: 60 }}
        direction="vertical"
        colors={CHART_COLORS}
        borderWidth={3}
        borderColor="rgba(255, 255, 255, 0.9)"
        labelColor="#ffffff"
        beforeSeparatorLength={6}
        afterSeparatorLength={6}
        valueFormat={(v) => (v == null ? "–" : `${v.toLocaleString("en-PK")}${unit}`)}
        theme={CHART_THEME}
        {...MOTION}
        tooltip={({ part }) => (
          <div className="chart-tooltip">
            <strong>{String(part.data.label ?? part.data.id)}</strong>
            <span>{part.formattedValue}</span>
          </div>
        )}
      />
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
