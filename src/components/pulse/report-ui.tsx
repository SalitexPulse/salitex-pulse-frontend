// Basit's screens built on Rasheed's E-Commerce Sale Report (src/data/report.ts is the only data source).
// Layers: tile or card -> side panel (ReportDetails) -> one day / one channel / one collection.
import type { CSSProperties, ReactNode } from "react";
import { ArrowUpRight, TrendingUp, TrendingDown } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceDot,
} from "recharts";
import { money } from "@/data/queries";
import { NotLiveBlock, NotLivePill } from "./not-live";
import type { FieldSource } from "@/lib/pulse/not-live";
import {
  adsMonth,
  channels,
  collectionsView,
  dayLabel,
  designFlags,
  longDay,
  mixRows,
  onlineRows,
  notLive,
  reportAlerts,
  stockView,
  targetPace,
  yesterday,
  type ReportData,
  reportQuery,
} from "@/data/report";
import { useQuery } from "@tanstack/react-query";
import { useReport, useLayers, useLayerActions } from "./hooks";
import { Card } from "./visuals";
import { Donut, DotStrip, Sparkline } from "./graphics";
import { PanelFrame } from "./panel-frame";
import { DefaultTrend } from "./window-trend";
import { SalesCalendar, TargetBullet, PriceScatter, type BulletRow } from "./charts";
import { ecomSettings } from "@/data/api";

const n = (v: number | null | undefined) =>
  v == null ? "–" : Math.round(v).toLocaleString("en-PK");
const signed = (v: number) =>
  `${v > 0 ? "+" : v < 0 ? "−" : ""}${Math.abs(Math.round(v)).toLocaleString("en-PK")}`;
const pct1 = (v: number | null) => (v == null ? "–" : `${v.toFixed(1)}%`);

const launchedLabel = (d: string) =>
  new Date(`${d.length === 7 ? `${d}-01` : d}T12:00:00`).toLocaleDateString("en", {
    month: "short",
    year: "numeric",
  });
const monthOf = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { month: "long" });
/** "2026-11-01" → "1 Nov": the first day of the range, said plainly. */
const monthDay = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
export function SourceChip({ r }: { r: ReportData }) {
  return (
    <span className="src-chip">
      {r.source} ·{" "}
      {new Date(`${r.reportDate}T12:00:00`).toLocaleDateString("en", {
        day: "numeric",
        month: "short",
      })}
    </span>
  );
}
export function Mini({
  title,
  value,
  tone,
  source,
  /** a small picture under the number: a ring, a bar, a trend. The number keeps its place. */
  visual,
  /** change in percent; the arrow and its colour carry the meaning, so the number stays light */
  delta,
  deltaNote,
}: {
  title: string;
  value: ReactNode;
  tone?: "bad" | "good" | undefined;
  /** the field's source from the server: when it is not live, a dash and the grey pill replace the number */
  source?: FieldSource | undefined;
  visual?: ReactNode;
  delta?: number | null | undefined;
  deltaNote?: string | undefined;
}) {
  const dead = source?.status === "not_live";
  return (
    <div className={`mini-stat ${visual ? "has-visual" : ""}`}>
      <small>{title}</small>
      <div className={`editorial ${dead ? "" : (tone ?? "")}`}>{dead ? "–" : value}</div>
      {dead ? <NotLivePill source={source} /> : null}
      {!dead && delta != null && (
        <span
          className={`mini-delta ${delta > 0 ? "up" : delta < 0 ? "down" : ""}`}
          title={deltaNote ? `${deltaNote}` : undefined}
        >
          {delta > 0 ? <TrendingUp size={12} /> : delta < 0 ? <TrendingDown size={12} /> : "–"}
          {Math.abs(Math.round(delta))}%
          {deltaNote ? <span className="mini-delta-note">{deltaNote}</span> : null}
        </span>
      )}
      {!dead && visual}
    </div>
  );
}

/** A thin progress bar with an optional goal mark: "how far to the target". */
function MiniBar({ pct, mark, color }: { pct: number; mark?: number; color?: string }) {
  return (
    <div
      className="mini-bar"
      role="img"
      aria-label={`${Math.round(pct)}%${mark != null ? `, target at ${Math.round(mark)}%` : ""}`}
    >
      <span
        style={{
          width: `${Math.min(100, Math.max(0, pct))}%`,
          background: color ?? "var(--section)",
        }}
      />
      {mark != null && <i style={{ left: `${Math.min(100, Math.max(0, mark))}%` }} />}
    </div>
  );
}

/** bars, one per item; each bar is a full-height button so it is easy to tap */
function Bars({
  values,
  labels,
  format,
  onPick,
  highlight,
}: {
  values: number[];
  labels: string[];
  format: (v: number) => string;
  onPick?: ((i: number) => void) | undefined;
  highlight?: number | undefined;
}) {
  const max = Math.max(...values, 1);
  return (
    <div className="rbars" role="group" aria-label="Daily bars">
      {values.map((v, i) => (
        <button
          type="button"
          key={labels[i] ?? i}
          className={`rbar ${i === highlight ? "hi" : ""}`}
          style={{ "--h": `${Math.max(2, (v / max) * 100)}%`, "--i": i } as CSSProperties}
          title={`${labels[i]} · ${format(v)}`}
          aria-label={`${labels[i]}: ${format(v)}`}
          data-zoom=""
          onClick={() => onPick?.(i)}
        >
          <i />
        </button>
      ))}
    </div>
  );
}

/** The tooltip for the sales line: the same words the bars used (day · money, then "View details"). */
function SalesTip({
  active,
  payload,
}: {
  active?: boolean | undefined;
  payload?: readonly { payload?: { date?: string; value?: number; suits?: number } }[] | undefined;
}) {
  const p = payload?.[0]?.payload;
  if (!active || !p?.date) return null;
  return (
    <div className="chart-tooltip">
      <strong>
        {dayLabel(p.date)} · {money(p.value ?? null)}
      </strong>
      <span>{n(p.suits)} suits · View details →</span>
    </div>
  );
}

/**
 * Sales by day as a smooth line with a soft fill, and the latest day called out.
 * Same days, same words as the bars it replaces; a tap (or Enter on a day) opens that day.
 */
function SalesLine({
  r,
  onPick,
  height = 168,
}: {
  r: ReportData;
  onPick: (date: string) => void;
  height?: number;
}) {
  const data = r.daily.map((d) => ({ date: d.date, value: d.value, suits: d.suits }));
  const last = data[data.length - 1];
  const top = Math.max(...data.map((d) => d.value), 1) * 1.12;
  if (!last) return <p className="spark-empty">No days yet.</p>;
  return (
    <div
      className="sales-line"
      style={{ height }}
      role="img"
      aria-label={`Sales by day, ${monthDay(data[0]?.date ?? r.reportDate)} to ${monthDay(last.date)}; latest ${money(last.value)}. Open "all days" for the list.`}
    >
      <span className="sales-now">
        <small>latest</small>
        {money(last.value)}
      </span>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{ top: 24, right: 8, bottom: 0, left: 8 }}
          onClick={(next: { activeTooltipIndex?: number }) => {
            const i = next?.activeTooltipIndex;
            const pick = i == null ? undefined : data[i];
            if (pick) onPick(pick.date);
          }}
        >
          <defs>
            <linearGradient id="sales-line-fill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--primary)" stopOpacity={0.3} />
              <stop offset="100%" stopColor="var(--primary)" stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={24}
            tick={{ fill: "var(--ink-soft)", fontSize: 11 }}
            tickFormatter={(v: string) => dayLabel(v)}
          />
          <YAxis hide domain={[0, top]} />
          <Tooltip
            content={<SalesTip />}
            cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
            wrapperStyle={{ outline: "none" }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="var(--primary)"
            strokeWidth={2}
            fill="url(#sales-line-fill)"
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff", fill: "var(--primary)" }}
            animationDuration={800}
            animationEasing="ease-out"
            style={{ cursor: "pointer" }}
          />
          <ReferenceDot
            x={last.date}
            y={last.value}
            r={5}
            fill="var(--primary)"
            stroke="#fff"
            strokeWidth={2}
            isFront
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

function PaceCard() {
  const { data: r } = useReport();
  const { open } = useLayerActions();
  const t = targetPace(r);
  const [yy, mm] = r.reportDate.split("-").map(Number);
  const daysInMonth = new Date(yy!, mm!, 0).getDate();
  const left = Math.max(0, t.monthly - t.achieved);
  const ahead = t.forecastGap >= 0;
  return (
    <Card
      title="Month target"
      tone="rose"
      meta={`${Number(r.reportDate.slice(8, 10))} of ${daysInMonth} days`}
      onClick={() => open("r-target")}
      className="pace-card"
    >
      <div className="pace-grid">
        <Donut
          size={164}
          stroke={18}
          center={`${t.achievedPct}%`}
          sub="sold"
          parts={[
            { value: t.achieved, color: "var(--section)", label: "Sold" },
            { value: left, color: "rgba(35,31,32,.1)", label: "Left" },
          ]}
        />
        <div className="pace-lines">
          <p className="pace-big editorial">{money(t.achieved)}</p>
          <small>
            {n(t.achieved)} of {n(t.monthly)} target
          </small>
          <div className="pace-need">
            <span>
              Needs{" "}
              <strong className={t.remainingPerDay > t.avgPerDay ? "bad" : "good"}>
                {money(t.remainingPerDay)}
              </strong>{" "}
              a day
            </span>
            <span>
              Doing <strong>{money(t.avgPerDay)}</strong> a day
            </span>
          </div>
          <div
            className="forecast"
            role="img"
            aria-label={`Forecast ${money(t.forecast)} of ${money(t.monthly)}`}
          >
            <span className="forecast-fill" style={{ width: `${t.achievedPct}%` }} />
            <i className="forecast-mark" style={{ left: `${Math.min(100, t.forecastPct)}%` }} />
            <b className="forecast-goal" />
          </div>
          <small className="forecast-label">
            Forecast {money(t.forecast)} ·{" "}
            <strong className={ahead ? "good" : "bad"}>
              {money(Math.abs(t.forecastGap))} {ahead ? "ahead" : "short"}
            </strong>
          </small>
        </div>
      </div>
    </Card>
  );
}

function YesterdayCard() {
  const { data: r } = useReport();
  const { open } = useLayerActions();
  const y = yesterday(r);
  const mix = r.mixYesterday;
  const stitched = mix["Stitched"] ?? 0;
  const unstitched = mix["Unstitched"] ?? 0;
  const per100 = (v: number) => Math.round((v / y.suits) * 100);
  const u = per100(unstitched);
  const s = per100(stitched);
  return (
    <Card
      title="Yesterday"
      tone="emerald"
      meta={dayLabel(y.date)}
      onClick={() => open("r-days", y.date)}
      className="yesterday-card"
    >
      <div className="yday-top">
        <div>
          <p className="editorial yday-big">{n(y.suits)}</p>
          <small>suits sold</small>
        </div>
        <div>
          <p className="editorial yday-big">{money(y.value)}</p>
          <small className={y.vsWeekPct < 0 ? "bad" : "good"}>
            {y.vsWeekPct < 0 ? "▼" : "▲"} {Math.abs(y.vsWeekPct)}% vs last 7 days
          </small>
        </div>
      </div>
      <DotStrip
        max={100}
        groups={[
          { n: u, color: "var(--section)", label: "unstitched" },
          { n: s, color: "var(--saffron)", label: "stitched" },
          { n: Math.max(0, 100 - u - s), color: "var(--plum)", label: "other" },
        ]}
      />
      <p className="yday-foot">
        <strong>{y.onSalePct}%</strong> sold on sale · per 100 suits
      </p>
    </Card>
  );
}

/** One colour per channel, used by the chart and its legend. */
const CHANNEL_COLORS: Record<string, string> = {
  Online: "var(--primary)",
  Sanaullah: "var(--saffron)",
  LAAM: "var(--emerald)",
  Daraz: "var(--indigo)",
};
const channelName = (platform: string) => platform.replace(" (units)", "");
const channelColor = (platform: string) => CHANNEL_COLORS[channelName(platform)] ?? "var(--plum)";

/**
 * Where the money comes from, day by day: the four channels stacked, so the mix and its drift are visible.
 * A single total hides which channel moved; this shows the share and its change at the same time.
 */
function ChannelFlow({ onPick }: { onPick: (platform: string) => void }) {
  const { data: r } = useReport();
  const c = channels(r);
  const keys = c.rows.map((p) => channelName(p.platform));
  const data = r.daily.map((d, i) => {
    const row: Record<string, string | number> = { date: d.date };
    for (const p of c.rows) row[channelName(p.platform)] = p.series[i] ?? 0;
    return row;
  });
  const total = c.value ?? 0;
  return (
    <div className="channel-flow">
      <div
        className="channel-flow-chart"
        role="img"
        aria-label={`Sales by channel, ${dayLabel(r.daily[0]?.date ?? r.reportDate)} to ${dayLabel(
          r.daily[r.daily.length - 1]?.date ?? r.reportDate,
        )}: ${c.rows.map((p) => `${channelName(p.platform)} ${money(p.value)}`).join(", ")}`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 2, bottom: 0, left: 2 }}>
            <defs>
              {keys.map((k) => (
                <linearGradient key={k} id={`flow-${k}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={CHANNEL_COLORS[k] ?? "var(--plum)"} stopOpacity={0.85} />
                  <stop
                    offset="100%"
                    stopColor={CHANNEL_COLORS[k] ?? "var(--plum)"}
                    stopOpacity={0.35}
                  />
                </linearGradient>
              ))}
            </defs>
            <XAxis
              dataKey="date"
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={30}
              tick={{ fill: "var(--ink-soft)", fontSize: 10 }}
              tickFormatter={(v: string) => dayLabel(v)}
            />
            <YAxis hide />
            <Tooltip
              cursor={{ stroke: "var(--border)", strokeWidth: 1 }}
              wrapperStyle={{ outline: "none" }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div className="chart-tooltip">
                    <strong>{dayLabel(String(label))}</strong>
                    {payload.map((row) => (
                      <span key={String(row.dataKey)}>
                        <i
                          className="tip-key"
                          style={{ background: CHANNEL_COLORS[String(row.dataKey)] }}
                        />
                        {String(row.dataKey)} · {money(Number(row.value ?? 0))}
                      </span>
                    ))}
                  </div>
                );
              }}
            />
            {keys.map((k) => (
              <Area
                key={k}
                type="monotone"
                dataKey={k}
                stackId="channels"
                stroke={CHANNEL_COLORS[k] ?? "var(--plum)"}
                strokeWidth={1.2}
                fill={`url(#flow-${k})`}
                animationDuration={700}
                animationEasing="ease-out"
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <ul className="channel-legend">
        {c.rows.map((p) => {
          const share = total > 0 && p.value != null ? (p.value / total) * 100 : null;
          return (
            <li key={p.platform}>
              <button type="button" onClick={() => onPick(p.platform)} data-zoom="">
                <i style={{ background: channelColor(p.platform) }} />
                <span className="channel-legend-name">{channelName(p.platform)}</span>
                <span className="channel-legend-share">
                  {share == null ? "–" : share > 0 && share < 1 ? "under 1%" : `${Math.round(share)}%`}
                </span>
                <strong>{money(p.value)}</strong>
                <small>
                  {n(p.orders)} {p.platform.startsWith("LAAM") ? "units" : "orders"}
                </small>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ReportToday() {
  const { data: r } = useReport();
  const { open, prefetch } = useLayerActions();
  const lastDate = r.daily[r.daily.length - 1]?.date;
  return (
    <div className="dashboard-main report-today" onPointerEnter={prefetch} onTouchStart={prefetch}>
      <div className="report-source">
        <SourceChip r={r} />
      </div>
      <div className="report-grid">
        <PaceCard />
        <YesterdayCard />
        <Card
          title={`Sales, ${r.daily.length} days`}
          tone="rose"
          meta="Rs lakh a day · tap a day"
          className="days-card"
        >
          <SalesLine r={r} onPick={(d) => open("r-days", d)} />
          <div className="rbars-foot">
            <span>{monthDay(r.daily[0]?.date ?? r.reportDate)}</span>
            <button type="button" className="link-btn" onClick={() => open("r-days", lastDate)}>
              all days <ArrowUpRight size={12} />
            </button>
            <span>{dayLabel(lastDate ?? r.reportDate)}</span>
          </div>
        </Card>
        <Card
          title="Where orders come from"
          tone="emerald"
          meta={`${monthOf(r.reportDate)} so far`}
          className="channel-card-tile"
        >
          <ChannelFlow onPick={(p) => open("r-channels", p)} />
        </Card>
      </div>
    </div>
  );
}

export function ReportSales() {
  const { data: r } = useReport();
  const { open } = useLayerActions();
  const ch = channels(r);
  const ads = adsMonth(r);
  const y = yesterday(r);
  const mix = mixRows(r);
  const mixMax = Math.max(...mix.map((m) => Math.max(m.yesterdayPct, m.monthPct)), 1);
  const pace = targetPace(r);
  // the last 7 days against the 7 before them, so each arrow compares like with like
  const avg = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);
  const change = (xs: number[]) => {
    const before = avg(xs.slice(-14, -7));
    return before ? Math.round((avg(xs.slice(-7)) / before - 1) * 100) : null;
  };
  const salesDelta = change(r.daily.map((d) => d.value));
  const suitsDelta = change(r.daily.map((d) => d.suits));
  const best = Math.max(...r.daily.map((d) => d.value), 1);
  const adTarget = ecomSettings().adCostTargetPct;
  const bullets: BulletRow[] = [
    {
      id: "sales",
      title: `${monthOf(r.reportDate)} sales`,
      ranges: [pace.monthly * 0.6, pace.monthly * 0.85, pace.monthly],
      measures: [pace.achieved],
      markers: [pace.forecast],
      unit: "Rs",
    },
    ...(ads.costPct == null
      ? []
      : [
          {
            id: "ads",
            title: "Ad cost of sales",
            ranges: [adTarget * 0.8, adTarget, adTarget * 1.5],
            measures: [ads.costPct],
            unit: "%",
          },
        ]),
    ...(ads.returnPct == null
      ? []
      : [
          {
            id: "returns",
            title: "Return rate",
            ranges: [12, 22, 35],
            measures: [ads.returnPct],
            unit: "%",
          },
        ]),
  ];

  return (
    <>
      <div className="section-metrics">
        <Mini
          title={`${monthOf(r.reportDate)} sales, Rs`}
          value={n(r.target.achieved)}
          visual={<MiniBar pct={pace.achievedPct} />}
          delta={salesDelta}
          deltaNote="vs last week"
        />
        <Mini
          title="Suits sold"
          value={n(r.target.units)}
          visual={<MiniBars values={r.daily.slice(-14).map((d) => d.suits)} />}
          delta={suitsDelta}
          deltaNote="vs last week"
        />
        <Mini
          title="Yesterday"
          value={money(y.value)}
          visual={
            <MiniBar pct={(y.value / best) * 100} color="var(--saffron)" mark={100} />
          }
          delta={y.vsWeekPct}
          deltaNote="vs 7-day average"
        />
      </div>
      <Card
        title="Every day"
        tone="rose"
        meta="Rs lakh · suits underneath"
        onClick={() => open("r-days")}
      >
        <SalesLine r={r} onPick={(d) => open("r-days", d)} />
        <Sparkline
          points={r.daily.map((d) => ({ day: d.date, value: d.suits }))}
          color="var(--emerald)"
          height={48}
          format={(v) => `${Math.round(v)} suits`}
          onPick={(i) => open("r-days", r.daily[i]?.date)}
        />
      </Card>
      <div className="two-up">
        <Card
          title="Month at a glance"
          tone="rose"
          meta={`${r.daily.length} days · darker is more`}
          onClick={() => open("r-days")}
        >
          <SalesCalendar days={r.daily.map((d) => ({ date: d.date, value: d.value }))} />
          <p className="chart-note">One square per day. The last row is the latest week.</p>
        </Card>
        <Card title="Targets" tone="indigo" meta="bar is now · line is the goal">
          {bullets.map((row) => (
            <TargetBullet key={row.id} row={row} />
          ))}
          <p className="chart-note">The line on sales is the forecast. Ad cost target is {adTarget}%.</p>
        </Card>
      </div>
      <Card title="What sold" tone="saffron" meta="share of suits · yesterday vs the month">
        <div className="mix-list">
          {mix.map((m) => (
            <div className="mix-row" key={m.type}>
              <span>{m.type}</span>
              <div className="mix-bars">
                <i className="y" style={{ width: `${(m.yesterdayPct / mixMax) * 100}%` }} />
                <i className="m" style={{ width: `${(m.monthPct / mixMax) * 100}%` }} />
              </div>
              <strong>
                {m.yesterdayPct.toFixed(0)}% <small>/ {m.monthPct.toFixed(1)}%</small>
              </strong>
            </div>
          ))}
          <p className="ads-legend">
            <span>
              <i className="mix-key y" /> yesterday
            </span>
            <span>
              <i className="mix-key m" /> month
            </span>
          </p>
        </div>
      </Card>
      <div className="two-up">
        <Card title="Sold on sale" tone="rose" meta="month vs yesterday">
          <div className="donut-pair">
            <Donut
              size={110}
              stroke={14}
              center={`${Math.round((r.mixSplit.month.onSale / (r.mixSplit.month.onSale + r.mixSplit.month.fullPrice)) * 100)}%`}
              sub="month"
              parts={[
                { value: r.mixSplit.month.onSale, color: "var(--section)", label: "On sale" },
                {
                  value: r.mixSplit.month.fullPrice,
                  color: "rgba(35,31,32,.14)",
                  label: "Full price",
                },
              ]}
            />
            <Donut
              size={110}
              stroke={14}
              center={`${y.onSalePct}%`}
              sub="yesterday"
              parts={[
                { value: r.mixSplit.yesterday.onSale, color: "var(--section)", label: "On sale" },
                {
                  value: r.mixSplit.yesterday.fullPrice,
                  color: "rgba(35,31,32,.14)",
                  label: "Full price",
                },
              ]}
            />
          </div>
        </Card>
        <Card title="Returned" tone="emerald" meta={`GTech, ${monthOf(r.reportDate)}`}>
          {ads.gtechSale == null || ads.gtechReturn == null || ads.returnPct == null ? (
            <NotLiveBlock
              source={r.fieldSources?.["online[].gtechSale"]}
              what="Sales and returns from the G-Tech shops appear here once G-Tech is connected."
            />
          ) : (
            <>
              <p className="editorial yday-big">{money(ads.gtechReturn)}</p>
              <small className="bad">
                {ads.returnPct.toFixed(1)}% of {money(ads.gtechSale)} sold
              </small>
              <div className="return-donut">
                <Donut
                  size={96}
                  stroke={13}
                  center={`${Math.round(ads.returnPct)}%`}
                  sub="back"
                  parts={[
                    { value: ads.gtechReturn, color: "var(--bad-ink)", label: "Returned" },
                    {
                      value: Math.max(0, ads.gtechSale - ads.gtechReturn),
                      color: "var(--section)",
                      label: "Kept",
                    },
                  ]}
                />
              </div>
            </>
          )}
        </Card>
      </div>
      <Card
        title="Channels"
        tone="emerald"
        meta={`${n(ch.orders)} orders · ${money(ch.value, true)} · tap for every day`}
      >
        <div className="channel-cards">
          {ch.rows.map((p) => (
            <button
              type="button"
              className="channel-card"
              key={p.platform}
              data-zoom=""
              onClick={() => open("r-channels", p.platform)}
            >
              <span>{p.platform.replace(" (units)", "")}</span>
              <strong className="editorial">{money(p.value)}</strong>
              <small>
                {n(p.orders)} {p.platform.startsWith("LAAM") ? "units" : "orders"}
              </small>
              <MiniBars values={p.series} />
            </button>
          ))}
        </div>
      </Card>
    </>
  );
}
function MiniBars({ values }: { values: number[] }) {
  const max = Math.max(...values, 1);
  return (
    <span className="mini-bars" aria-hidden="true">
      {values.map((v, i) => (
        <i key={i} style={{ "--h": `${Math.max(3, (v / max) * 100)}%` } as CSSProperties} />
      ))}
    </span>
  );
}

/** Extra ad numbers from Rasheed's spending report, shown above Basit's existing ads screen. */
export function ReportAdsTop() {
  const { data: r } = useReport();
  const a = adsMonth(r);
  const fs = r.fieldSources ?? {};
  const rs = (x: number | null, f: (v: number) => string) => (x == null ? "–" : f(x));
  return (
    <>
      <div className="section-metrics">
        <Mini title="Ad spend" value={money(a.spend)} source={fs["online[].spend"]} />
        <Mini
          title="Cost of sales"
          value={rs(a.costPct, (v) => `${v.toFixed(0)}%`)}
          source={fs["online[].spend"]}
          tone={a.costPct != null && a.costPct > 15 ? "bad" : undefined}
          visual={
            a.costPct == null ? undefined : (
              <MiniBar pct={a.costPct} color="var(--indigo)" />
            )
          }
        />
        <Mini
          title="Per order"
          value={rs(a.cpo, (v) => `Rs ${n(v)}`)}
          source={fs["online[].spend"]}
        />
      </div>
      <div className="section-metrics">
        <Mini title="Conversion" value={rs(a.crPct, (v) => `${v.toFixed(2)}%`)} />
        <Mini title="Visitors" value={rs(a.traffic, (v) => `${(v / 1000).toFixed(0)}k`)} />
        <Mini
          title="Return on spend"
          value={rs(a.roi, (v) => `${v.toFixed(1)}×`)}
          source={fs["online[].spend"]}
        />
      </div>
      <div className="section-metrics">
        <Mini
          title="Average order"
          value={rs(a.aov, (v) => `Rs ${n(v)}`)}
          source={fs["online[].finalNet"]}
        />
        <Mini title="Suits per order" value={rs(a.upt, (v) => v.toFixed(2))} />
        <Mini
          title="Price per suit"
          value={rs(a.asp, (v) => `Rs ${n(v)}`)}
          source={fs["online[].finalNet"]}
        />
      </div>
    </>
  );
}
export function adsDays(r: ReportData, target: number) {
  return {
    target,
    perDay: onlineRows(r).map((x) => ({
      day: x.date,
      costPct: x.costPct == null ? null : Math.round(x.costPct * 10) / 10,
      spend: x.spend ?? 0,
      net: x.finalNet ?? 0,
    })),
  };
}

/** One colour per collection in the share donut; the tail goes to "other". */
const COL_COLORS = [
  "var(--primary)",
  "var(--saffron)",
  "var(--emerald)",
  "var(--indigo)",
  "var(--plum)",
  "#e8799f",
];

/** The collections as one donut: each slice is that collection's share of the pieces sold. */
function CollectionShare({ cols }: { cols: ReturnType<typeof collectionsView> }) {
  const total = cols.reduce((s, c) => s + c.sold, 0);
  if (!total) return null;
  const named = cols.slice(0, COL_COLORS.length).map((c, i) => ({
    name: c.name,
    sold: c.sold,
    color: COL_COLORS[i] ?? "var(--plum)",
  }));
  const rest = cols.slice(COL_COLORS.length).reduce((s, c) => s + c.sold, 0);
  const parts = rest > 0 ? [...named, { name: "Other", sold: rest, color: "rgba(35,31,32,.3)" }] : named;
  return (
    <Card
      title="Share of collections"
      tone="saffron"
      meta={`${cols.length} collections · pieces sold`}
    >
      <div className="col-share">
        <Donut
          size={168}
          stroke={20}
          center={n(total)}
          sub="suits sold"
          parts={parts.map((p) => ({ value: p.sold, color: p.color, label: p.name }))}
        />
        <ul className="col-legend">
          {parts.map((p) => (
            <li key={p.name}>
              <i style={{ background: p.color }} />
              <span>{p.name}</span>
              <strong>{Math.round((p.sold / total) * 100)}%</strong>
              <small>{n(p.sold)} sold</small>
            </li>
          ))}
        </ul>
      </div>
    </Card>
  );
}

export function ReportCollections() {
  const { data: r } = useReport();
  const { open } = useLayerActions();
  const cols = collectionsView(r);
  const flagged = cols.flatMap((c) =>
    c.designs.filter((d) => designFlags(d, c.ageDays).includes("sells out soon")),
  );
  const pl = r.printedLawn;
  if (!cols.length)
    return (
      <NotLiveBlock
        source={r.fieldSources?.["collections"]}
        what="The collection reports (sold, left, selling out, printed lawn) appear here once the Shopify collection names and the stock added at launch are available."
      />
    );
  return (
    <>
      <div className="section-metrics">
        <Mini title="Collections" value={String(cols.length)} />
        <Mini title="Sold yesterday" value={n(cols.reduce((s, c) => s + c.yesterday, 0))} />
        <Mini
          title="Selling out"
          value={String(flagged.length)}
          tone={flagged.length ? "bad" : undefined}
        />
      </div>
      <CollectionShare cols={cols} />
      <Card
        title="Price against sold"
        tone="saffron"
        meta="one dot per collection · tap to open"
      >
        <PriceScatter
          rows={cols.map((c) => ({ name: c.name, price: c.price, sold: c.sold }))}
          onPick={(name) => open("r-collections", name)}
        />
        <p className="chart-note">Right of centre is dearer, higher up is moving faster.</p>
      </Card>
      <div className="col-grid">
        {cols.map((c) => (
          <button
            type="button"
            key={c.name}
            className="col-card glass-card saffron interactive-card"
            data-zoom=""
            onClick={() => open("r-collections", c.name)}
          >
            <Donut
              size={84}
              stroke={11}
              center={`${c.soldPct}%`}
              parts={[
                { value: c.sold, color: "var(--section)", label: "Sold" },
                {
                  value: Math.max(0, c.added - c.sold),
                  color: "rgba(35,31,32,.12)",
                  label: "Left",
                },
              ]}
            />
            <span className="col-text">
              <strong>{c.name}</strong>
              <small>
                {n(c.sold)} of {n(c.added)} sold
              </small>
              <small>
                Rs {n(c.price)} · {launchedLabel(c.launched)}
              </small>
              <span className="flag-chips">
                {c.yesterday > 0 && <em className="good-chip">+{c.yesterday} yesterday</em>}
                {c.slow && <em className="warn-chip">slow</em>}
              </span>
            </span>
          </button>
        ))}
      </div>
      <Card
        title="Printed lawn"
        tone="saffron"
        meta={`${n(pl.daily.reduce((s, d) => s + d.qty, 0))} suits in ${monthOf(r.reportDate)}`}
      >
        <Bars
          values={pl.daily.map((d) => d.qty)}
          labels={pl.daily.map((d) => dayLabel(d.date))}
          format={(v) => `${v} suits`}
          highlight={pl.daily.length - 1}
        />
        <p className="rbars-title">Printed lawn yesterday, by collection</p>
        <div>
          {pl.yesterday.map((c) => (
            <div className="bar-list-row" key={c.collection}>
              <span>{c.collection}</span>
              <div className="bar-list-track">
                <span
                  style={{
                    width: `${(c.qty / Math.max(...pl.yesterday.map((x) => x.qty))) * 100}%`,
                  }}
                />
              </div>
              <strong>{c.qty}</strong>
            </div>
          ))}
        </div>
      </Card>
    </>
  );
}

export function ReportStock() {
  const { data: r } = useReport();
  const { open } = useLayerActions();
  const s = stockView(r);
  const maxType = Math.max(...s.types.map((t) => t.afterDiscount), 1);
  const maxCat = Math.max(...s.categories.map((c) => c.qty), 1);
  const fs = r.fieldSources ?? {};
  return (
    <>
      {s.totals.diff == null ? (
        <NotLiveBlock
          source={fs["stockByLocation[].gtechQty"]}
          what="Whether G-Tech and the website agree appears here once G-Tech is connected."
        />
      ) : (
        <div
          className="stock-alert"
          role="button"
          tabIndex={0}
          data-zoom=""
          onClick={() => open("r-stock")}
          onKeyDown={(e) => e.key === "Enter" && open("r-stock")}
        >
          <strong className="editorial">{n(Math.abs(s.totals.diff))}</strong>
          <span>pieces: GTech and the website are not the same</span>
          <ArrowUpRight size={16} />
        </div>
      )}
      <div className="section-metrics">
        <Mini title="Pieces" value={n(s.totals.qty)} />
        <Mini title="Retail value" value={money(s.totals.retail)} />
        <Mini
          title="After discount"
          value={money(s.totals.afterDiscount)}
          visual={
            <MiniBar
              pct={s.totals.retail ? (s.totals.afterDiscount / s.totals.retail) * 100 : 0}
              color="var(--plum)"
            />
          }
        />
      </div>
      <Card
        title="Stock by type"
        tone="plum"
        meta="after-discount value · change since yesterday"
        onClick={() => open("r-stock")}
      >
        {s.types.map((t) => (
          <div className="stock-row" key={t.type}>
            <span>{t.type}</span>
            <div className="bar-list-track">
              <span style={{ width: `${(t.afterDiscount / maxType) * 100}%` }} />
            </div>
            <strong>{money(t.afterDiscount)}</strong>
            <em
              className={
                t.qtyChange == null ? "" : t.qtyChange < 0 ? "bad" : t.qtyChange > 0 ? "good" : ""
              }
            >
              {t.qtyChange ? signed(t.qtyChange) : "–"}
            </em>
          </div>
        ))}
      </Card>
      <Card
        title="Live on the website"
        tone="plum"
        meta="pieces in stock · the dot is what is live"
      >
        {!s.categories.length && (
          <NotLiveBlock
            source={fs["stockByCategory"]}
            what="Stock by category follows Rasheed's own category list, which is not in Shopify yet."
          />
        )}
        {s.categories.map((c) => (
          <div className="stock-row cat" key={c.category}>
            <span>{c.category.toLowerCase()}</span>
            <div className="bar-list-track">
              <span style={{ width: `${(c.qty / maxCat) * 100}%` }} />
              <i className="live-dot" style={{ left: `${(c.liveOnWebsite / maxCat) * 100}%` }} />
            </div>
            <strong>{n(c.qty)}</strong>
            <em>{n(c.liveOnWebsite)} live</em>
          </div>
        ))}
      </Card>
      <Card
        title="Where the stock sits"
        tone="plum"
        meta="website stock vs GTech"
        onClick={() => open("r-stock")}
      >
        <LocationRows />
      </Card>
    </>
  );
}
function LocationRows() {
  const { data: r } = useReport();
  const s = stockView(r);
  return (
    <div className="loc-list">
      {s.locations.map((l) => (
        <div className="loc-row" key={l.location}>
          <span>{l.location.replace("Outlet - ", "")}</span>
          <strong>{n(l.qty)}</strong>
          <small>GTech {n(l.gtechQty)}</small>
          {l.diff != null && <em className="bad">{signed(l.diff)}</em>}
        </div>
      ))}
      <div className="loc-row total">
        <span>Total</span>
        <strong>{n(s.totals.qty)}</strong>
        <small>GTech {n(s.totals.gtechQty)}</small>
        {s.totals.diff != null && <em className="bad">{signed(s.totals.diff)}</em>}
      </div>
    </div>
  );
}

export function RailChannels({ precise = false }: { precise?: boolean }) {
  const { data: r } = useReport();
  const { open } = useLayerActions();
  const c = channels(r);
  const max = Math.max(...c.rows.map((p) => p.value ?? 0), 1);
  return (
    <div className="rail-channels">
      {c.rows.map((p) => (
        <button
          type="button"
          className="rail-channel"
          key={p.platform}
          data-zoom=""
          onClick={() => open("r-channels", p.platform)}
        >
          <span>{p.platform.replace(" (units)", "")}</span>
          <div className="bar-list-track">
            <span style={{ width: `${((p.value ?? 0) / max) * 100}%` }} />
          </div>
          <strong>{money(p.value, precise)}</strong>
        </button>
      ))}
    </div>
  );
}

/* ---------- the side panel (layers 2 and 3) ---------- */
function DaysTable({ r, onPick }: { r: ReportData; onPick: (date: string) => void }) {
  const rows = onlineRows(r);
  return (
    <table className="report-table">
      <thead>
        <tr>
          <th>Day</th>
          <th>Suits</th>
          <th>Sales</th>
          <th>Ad cost</th>
        </tr>
      </thead>
      <tbody>
        {r.daily.map((d, i) => (
          <tr
            key={d.date}
            tabIndex={0}
            data-inner=""
            onClick={() => onPick(d.date)}
            onKeyDown={(e) => e.key === "Enter" && onPick(d.date)}
          >
            <td>{dayLabel(d.date)}</td>
            <td>{n(d.suits)}</td>
            <td>{money(d.value)}</td>
            <td>{pct1(rows[i]?.costPct ?? null)}</td>
          </tr>
        ))}
        <tr className="total">
          <td>Total</td>
          <td>{n(r.target.units)}</td>
          <td>{money(r.target.achieved)}</td>
          <td>{pct1(adsMonth(r).costPct)}</td>
        </tr>
      </tbody>
    </table>
  );
}

export function DayBody({ r, date }: { r: ReportData; date: string }) {
  const i = r.daily.findIndex((d) => d.date === date);
  const o = onlineRows(r)[i];
  const d = r.daily[i];
  if (!o || !d) return <p className="spark-empty">No numbers for this day.</p>;
  const sana = r.sanaullah[i];
  const daraz = r.daraz[i];
  const laam = r.laam[i];
  const fs = r.fieldSources ?? {};
  return (
    <>
      <div className="section-metrics">
        <Mini title="Suits" value={n(d.suits)} />
        <Mini title="Orders" value={n(o.orders)} />
        <Mini title="Net sale" value={money(o.net)} />
      </div>
      <div className="section-metrics">
        <Mini title="Ad spend" value={money(o.spend)} source={fs["online[].spend"]} />
        <Mini title="Cost of sales" value={pct1(o.costPct)} source={fs["online[].spend"]} />
        <Mini title="Per order" value={`Rs ${n(o.cpo)}`} source={fs["online[].spend"]} />
      </div>
      <div className="section-metrics">
        <Mini title="Visitors" value={n(o.traffic)} />
        <Mini title="Conversion" value={o.crPct == null ? "–" : `${o.crPct.toFixed(2)}%`} />
        <Mini title="Average order" value={`Rs ${n(o.aov)}`} source={fs["online[].finalNet"]} />
      </div>
      <h3 className="panel-h">GTech</h3>
      <div className="section-metrics">
        <Mini
          title="Sold"
          value={o.gtechSale == null ? "–" : money(o.gtechSale)}
          source={fs["online[].gtechSale"]}
        />
        <Mini
          title="Returned"
          value={o.gtechReturn == null ? "–" : money(o.gtechReturn)}
          tone={o.returnPct != null && o.returnPct > 25 ? "bad" : undefined}
          source={fs["online[].gtechReturn"]}
        />
        <Mini title="Return rate" value={pct1(o.returnPct)} source={fs["online[].gtechSale"]} />
      </div>
      <h3 className="panel-h">Marketplaces this day</h3>
      <div className="section-metrics">
        <Mini
          title="Sanaullah"
          value={sana && sana.orders ? `${sana.orders} · ${money(sana.value)}` : "none"}
        />
        <Mini
          title="Daraz"
          value={daraz && daraz.orders ? `${daraz.orders} · ${money(daraz.value)}` : "none"}
        />
        <Mini
          title="LAAM"
          value={laam ? `${laam.units} units · ${money(laam.value)}` : "–"}
          source={fs["laam"]}
        />
      </div>
    </>
  );
}

function ChannelBody({ r, platform }: { r: ReportData; platform: string }) {
  const c = channels(r);
  const p = c.rows.find((x) => x.platform === platform);
  if (!p) return null;
  const rows: { date: string; a: number; b: number | null }[] =
    platform === "Online"
      ? onlineRows(r).map((x) => ({ date: x.date, a: x.orders, b: x.finalNet }))
      : platform === "Sanaullah"
        ? r.sanaullah.map((x) => ({ date: x.date, a: x.orders, b: x.value }))
        : platform === "Daraz"
          ? r.daraz.map((x) => ({ date: x.date, a: x.orders, b: x.value }))
          : r.laam.map((x) => ({ date: x.date, a: x.units, b: x.value }));
  const fs = r.fieldSources ?? {};
  const spend =
    p.spend ??
    (p.value != null && p.spendPct != null ? Math.round(p.value * (p.spendPct / 100)) : null);
  const src = fs[`platforms.${platform.replace(" (units)", "")}`];
  return (
    <>
      <div className="section-metrics">
        <Mini
          title={p.platform.startsWith("LAAM") ? "Units" : "Orders"}
          value={n(p.orders)}
          source={platform === "LAAM (units)" ? src : undefined}
        />
        <Mini
          title="Sales"
          value={money(p.value)}
          source={platform === "Online" ? fs["online[].finalNet"] : src}
        />
        <Mini
          title="Ad spend"
          value={spend == null ? "–" : `${money(spend)} · ${p.spendPct}%`}
          source={
            platform === "Online"
              ? fs["online[].spend"]
              : platform === "LAAM (units)"
                ? src
                : undefined
          }
        />
      </div>
      {p.spend == null && p.value != null && p.spendPct != null && (
        <p className="panel-note">
          LAAM’s spend is blank in Rasheed’s summary; this is {p.spendPct}% of sales, his own rate.
        </p>
      )}
      <Bars
        values={rows.map((x) => x.b ?? 0)}
        labels={rows.map((x) => dayLabel(x.date))}
        format={(v) => money(v)}
      />
      <table className="report-table">
        <thead>
          <tr>
            <th>Day</th>
            <th>{p.platform.startsWith("LAAM") ? "Units" : "Orders"}</th>
            <th>Sales</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((x) => (
            <tr key={x.date}>
              <td>{dayLabel(x.date)}</td>
              <td>{x.a ? n(x.a) : "–"}</td>
              <td>{x.b ? money(x.b) : "–"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function CollectionBody({ r, name }: { r: ReportData; name: string }) {
  const c = collectionsView(r).find((x) => x.name === name);
  if (!c) return null;
  const state = (d: (typeof c.designs)[number]) => designFlags(d, c.ageDays);
  const soldOut = c.designs.filter((d) => d.added > 0 && d.available === 0).length;
  const notLive = c.designs.filter((d) => d.added === 0).length;
  const soon = c.designs.filter((d) => state(d).includes("sells out soon")).length;
  const rest = c.designs.length - soldOut - notLive - soon;
  return (
    <>
      <div className="section-metrics">
        <Mini title="Sold" value={`${n(c.sold)} of ${n(c.added)}`} />
        <Mini title="Sales" value={money(c.value)} />
        <Mini title="Yesterday" value={String(c.yesterday)} />
      </div>
      <DotStrip
        groups={[
          { n: soldOut, color: "var(--saffron)", label: "sold out" },
          { n: soon, color: "var(--bad-ink)", label: "selling out" },
          { n: Math.max(0, rest), color: "var(--emerald)", label: "in stock" },
          { n: notLive, color: "rgba(35,31,32,.25)", label: "not live" },
        ]}
      />
      <table className="report-table design-table">
        <thead>
          <tr>
            <th>Design</th>
            <th>Sold</th>
            <th>Left</th>
            <th>Yday</th>
          </tr>
        </thead>
        <tbody>
          {c.designs.map((d) => {
            const f = state(d);
            const sell = d.added ? Math.round((d.sold / d.added) * 100) : null;
            return (
              <tr key={d.code}>
                <td>
                  {d.code}
                  {f.map((x) => (
                    <em className={x === "sells out soon" ? "warn-chip" : "mute-chip"} key={x}>
                      {x}
                    </em>
                  ))}
                  {sell != null && sell > 100 && <em className="mute-chip">sheet error</em>}
                </td>
                <td>{d.added ? `${d.sold} (${sell}%)` : "–"}</td>
                <td>{d.added ? n(d.available) : "–"}</td>
                <td>{d.yesterday || "–"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

function CollectionsList({ r, onPick }: { r: ReportData; onPick: (name: string) => void }) {
  return (
    <table className="report-table">
      <thead>
        <tr>
          <th>Collection</th>
          <th>Sold</th>
          <th>Yday</th>
        </tr>
      </thead>
      <tbody>
        {collectionsView(r).map((c) => (
          <tr
            key={c.name}
            tabIndex={0}
            data-inner=""
            onClick={() => onPick(c.name)}
            onKeyDown={(e) => e.key === "Enter" && onPick(c.name)}
          >
            <td>
              {c.name}
              {c.slow && <em className="warn-chip">slow</em>}
            </td>
            <td>{c.soldPct}%</td>
            <td>{c.yesterday || "–"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const CRUMBS: Record<string, string> = {
  "r-target": "Month target",
  "r-days": "Days",
  "r-channels": "Channels",
  "r-collections": "Collections",
  "r-stock": "Stock",
  alerts: "Needs attention",
};
export function ReportDetails() {
  const { data: r } = useQuery(reportQuery);
  const { search, update, open } = useLayers();
  const panel = search.panel;
  const row = search.row;
  if (panel && !(panel.startsWith("r-") || panel === "alerts")) return null; // another window's panel
  // closed: keep the frame mounted (empty) so a window that is leaving can finish its exit animation (returning null here cut it short)
  if (!panel || !r)
    return (
      <PanelFrame
        panel={undefined}
        row={undefined}
        title=""
        tone="rose"
        root="Today"
        onBack={() => {}}
      >
        {null}
      </PanelFrame>
    );
  const back = () => {
    const { row: _row, q: _q, ...rest } = search;
    update(rest);
  };
  const t = targetPace(r);
  let title = "";
  let tone = "rose";
  let body: ReactNode = null;
  if (panel === "r-target" || panel === "r-days") {
    tone = "rose";
    title = row ? longDay(row) : `${money(t.achieved)} of ${money(t.monthly)}`;
    body = row ? (
      <DayBody r={r} date={row} />
    ) : (
      <>
        <div className="section-metrics">
          <Mini title="Needs a day" value={money(t.remainingPerDay)} tone="bad" />
          <Mini title="Doing a day" value={money(t.avgPerDay)} />
          <Mini title="Forecast" value={money(t.forecast)} />
        </div>
        <DaysTable r={r} onPick={(d) => open("r-days", d)} />
      </>
    );
  } else if (panel === "r-channels") {
    tone = "emerald";
    title = row ?? "Channels";
    body = row ? (
      <ChannelBody r={r} platform={row} />
    ) : (
      <div className="rail-channels">
        <RailChannels precise />
      </div>
    );
  } else if (panel === "r-collections") {
    tone = "saffron";
    title = row ?? "Collections";
    body = row ? (
      <CollectionBody r={r} name={row} />
    ) : (
      <CollectionsList r={r} onPick={(c) => open("r-collections", c)} />
    );
  } else if (panel === "r-stock") {
    tone = "plum";
    title = "Stock, GTech and website";
    body = (
      <>
        <LocationRows />
        <h3 className="panel-h">By category</h3>
        <table className="report-table">
          <thead>
            <tr>
              <th>Category</th>
              <th>Pieces</th>
              <th>Live</th>
            </tr>
          </thead>
          <tbody>
            {r.stockByCategory.map((c) => (
              <tr key={c.category}>
                <td>{c.category.toLowerCase()}</td>
                <td>{n(c.qty)}</td>
                <td>{n(c.liveOnWebsite)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    );
  } else if (panel === "alerts") {
    title = "Needs attention";
    body = (
      <div>
        {reportAlerts(r).map((a, i) => (
          <div
            role="button"
            tabIndex={0}
            className="alert-item"
            key={`${a.id}-${i}`}
            data-zoom=""
            onClick={() => open(a.card)}
            onKeyDown={(e) => e.key === "Enter" && open(a.card)}
          >
            <span className={`alert-icon ${a.severity === "red" ? "red" : ""}`}>!</span>
            <div className="alert-text">
              {a.title}
              <small>{a.body}</small>
            </div>
          </div>
        ))}
      </div>
    );
  } else return null;
  return (
    <PanelFrame
      panel={panel}
      row={row}
      title={title}
      tone={tone}
      root="Today"
      subtitle={`${r.source} · ${r.reportDate}`}
      source={`REPORT · ${new Date(`${r.reportDate}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }).toUpperCase()}`}
      crumb={CRUMBS[panel] ?? panel}
      onBack={back}
    >
      <DefaultTrend panel={panel} row={row} />
      {body}
    </PanelFrame>
  );
}
