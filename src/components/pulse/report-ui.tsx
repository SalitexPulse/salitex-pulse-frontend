// Basit's screens built on Rasheed's E-Commerce Sale Report (src/data/report.ts is the only data source).
// Layers: tile or card -> side panel (ReportDetails) -> one day / one channel / one collection.
import { useEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent, ReactNode } from "react";
import { ArrowUpRight, TrendingUp, TrendingDown, X } from "lucide-react";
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
import {
  SalesCalendar,
  TargetBullet,
  PriceScatter,
  CollectionPie,
  type BulletRow,
} from "./charts";
import { ecomSettings } from "@/data/api";
import { Tip } from "./tip";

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
        <Tip
          size="small"
          align="left"
          label={
            <>
              <strong>
                {delta > 0 ? "Up" : delta < 0 ? "Down" : "No change"} {Math.abs(Math.round(delta))}%
              </strong>
              {deltaNote ? <span>{deltaNote}</span> : null}
            </>
          }
        >
          <span className={`mini-delta ${delta > 0 ? "up" : delta < 0 ? "down" : ""}`}>
            {delta > 0 ? <TrendingUp size={12} /> : delta < 0 ? <TrendingDown size={12} /> : "–"}
            {Math.abs(Math.round(delta))}%
            {deltaNote ? <span className="mini-delta-note">{deltaNote}</span> : null}
          </span>
        </Tip>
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
        <Tip
          key={labels[i] ?? i}
          focusable={false}
          align={i === 0 ? "left" : i === values.length - 1 ? "right" : "center"}
          label={
            <>
              <strong>{labels[i]}</strong>
              <span>{format(v)}</span>
            </>
          }
        >
          <button
            type="button"
            className={`rbar ${i === highlight ? "hi" : ""}`}
            style={{ "--h": `${Math.max(2, (v / max) * 100)}%`, "--i": i } as CSSProperties}
            aria-label={`${labels[i]}: ${format(v)}`}
            data-zoom=""
            onClick={() => onPick?.(i)}
          >
            <i />
          </button>
        </Tip>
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
            allowEscapeViewBox={{ x: false, y: false }}
            wrapperStyle={{ outline: "none", maxWidth: 210, pointerEvents: "none", zIndex: 4 }}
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
  // A click on the chart opens the channel band that sits under the pointer.
  // The plot runs from 6px at the top to 30px above the bottom (the day labels sit there).
  const openBand = (e: MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const plotTop = 6;
    const plotH = Math.max(1, rect.height - plotTop - 30);
    const fx = Math.min(1, Math.max(0, (e.clientX - rect.left - 2) / Math.max(1, rect.width - 4)));
    const fy = Math.min(1, Math.max(0, (e.clientY - rect.top - plotTop) / plotH));
    const i = Math.round(fx * (data.length - 1));
    const at = data[i];
    if (!at) return;
    const vals = keys.map((k) => Number(at[k] ?? 0));
    const sum = vals.reduce((a, b) => a + b, 0);
    if (!sum) return;
    const y = sum * (1 - fy); // in money, counted from the bottom of the stack
    let acc = 0;
    let pick = keys[keys.length - 1];
    for (let k = 0; k < keys.length; k++) {
      acc += vals[k] ?? 0;
      if (y <= acc) {
        pick = keys[k];
        break;
      }
    }
    const row = c.rows.find((p) => channelName(p.platform) === pick);
    if (row) onPick(row.platform);
  };
  return (
    <div className="channel-flow">
      <div
        className="channel-flow-chart clickable"
        role="img"
        data-zoom=""
        onClick={openBand}
        aria-label={`Sales by channel, ${dayLabel(r.daily[0]?.date ?? r.reportDate)} to ${dayLabel(
          r.daily[r.daily.length - 1]?.date ?? r.reportDate,
        )}: ${c.rows.map((p) => `${channelName(p.platform)} ${money(p.value)}`).join(", ")}. Tap a band to open that channel.`}
      >
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 6, right: 2, bottom: 0, left: 2 }}>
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
              allowEscapeViewBox={{ x: false, y: false }}
              wrapperStyle={{ outline: "none", maxWidth: 236, pointerEvents: "none", zIndex: 4 }}
              content={({ active, payload, label }) => {
                if (!active || !payload?.length) return null;
                return (
                  <div className="chart-tooltip rich">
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
                strokeWidth={1.6}
                fill={CHANNEL_COLORS[k] ?? "var(--plum)"}
                fillOpacity={0.24}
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
      <p className="channel-hint">Tap a band or a name to open that channel.</p>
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
    <div className="sales-stack">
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
        meta="Rs lakh · tap a day"
        onClick={() => open("r-days")}
      >
        <SalesLine r={r} onPick={(d) => open("r-days", d)} height={152} />
        <Sparkline
          points={r.daily.map((d) => ({ day: d.date, value: d.suits }))}
          color="var(--emerald)"
          height={42}
          format={(v) => `${Math.round(v)} suits`}
          onPick={(i) => open("r-days", r.daily[i]?.date)}
        />
      </Card>
      <div className="two-up">
        <Card
          title="Month at a glance"
          tone="rose"
          meta="tap a day"
          onClick={() => open("r-calendar")}
        >
          <SalesCalendar
            days={r.daily.map((d) => ({ date: d.date, value: d.value }))}
            onPick={(d) => open("r-days", d)}
          />
        </Card>
        <Card title="Targets" tone="indigo" meta="now vs goal">
          {bullets.map((row) => (
            <TargetBullet key={row.id} row={row} />
          ))}
          <p className="chart-note">Line on sales is the forecast · ad cost target {adTarget}%.</p>
        </Card>
      </div>
      <Card title="What sold" tone="saffron" meta="yesterday vs month">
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
              size={96}
              stroke={12}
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
              size={96}
              stroke={12}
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
            <div className="return-row">
              <div>
                <p className="editorial yday-big">{money(ads.gtechReturn)}</p>
                <small className="bad">
                  {ads.returnPct.toFixed(1)}% of {money(ads.gtechSale)} sold
                </small>
              </div>
              <Donut
                size={88}
                stroke={12}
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
          )}
        </Card>
      </div>
      <Card
        title="Channels"
        tone="emerald"
        meta={`${n(ch.orders)} orders · ${money(ch.value)}`}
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
    </div>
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

/** One number in the Ad efficiency card: label on the left, value on the right. */
function AdsStat({
  label,
  value,
  source,
  tone,
  visual,
}: {
  label: string;
  value: string;
  source?: FieldSource | undefined;
  tone?: "bad" | undefined;
  visual?: ReactNode;
}) {
  const dead = source?.status === "not_live";
  return (
    <div className="ads-eff-stat">
      <small>{label}</small>
      <strong className={`editorial ${!dead && tone ? tone : ""}`}>{dead ? "–" : value}</strong>
      {dead ? (
        <NotLivePill source={source} />
      ) : visual ? (
        <div className="ads-eff-visual">{visual}</div>
      ) : null}
    </div>
  );
}

/** Extra ad numbers from Rasheed's spending report, shown above Basit's existing ads screen. */
export function ReportAdsTop() {
  const { data: r } = useReport();
  const a = adsMonth(r);
  const fs = r.fieldSources ?? {};
  const rs = (x: number | null, f: (v: number) => string) => (x == null ? "–" : f(x));
  return (
    <Card
      title="Ad efficiency"
      tone="indigo"
      meta={`${monthOf(r.reportDate)} so far`}
      className="ads-eff-card"
    >
      <div className="ads-eff">
        <div className="ads-eff-group">
          <h4 className="ads-eff-label">Spend</h4>
          <AdsStat label="Ad spend" value={money(a.spend)} source={fs["online[].spend"]} />
          <AdsStat
            label="Cost of sales"
            value={rs(a.costPct, (v) => `${v.toFixed(0)}%`)}
            source={fs["online[].spend"]}
            tone={a.costPct != null && a.costPct > 15 ? "bad" : undefined}
            visual={
              a.costPct == null ? undefined : <MiniBar pct={a.costPct} color="var(--indigo)" />
            }
          />
          <AdsStat
            label="Per order"
            value={rs(a.cpo, (v) => `Rs ${n(v)}`)}
            source={fs["online[].spend"]}
          />
        </div>
        <div className="ads-eff-group">
          <h4 className="ads-eff-label">Traffic</h4>
          <AdsStat label="Conversion" value={rs(a.crPct, (v) => `${v.toFixed(2)}%`)} />
          <AdsStat label="Visitors" value={rs(a.traffic, (v) => `${(v / 1000).toFixed(0)}k`)} />
          <AdsStat
            label="Return on spend"
            value={rs(a.roi, (v) => `${v.toFixed(1)}×`)}
            source={fs["online[].spend"]}
          />
        </div>
        <div className="ads-eff-group">
          <h4 className="ads-eff-label">Order value</h4>
          <AdsStat
            label="Average order"
            value={rs(a.aov, (v) => `Rs ${n(v)}`)}
            source={fs["online[].finalNet"]}
          />
          <AdsStat label="Suits per order" value={rs(a.upt, (v) => v.toFixed(2))} />
          <AdsStat
            label="Price per suit"
            value={rs(a.asp, (v) => `Rs ${n(v)}`)}
            source={fs["online[].finalNet"]}
          />
        </div>
      </div>
    </Card>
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

/** The cut-pie details for one collection: the slice slides out of the pie while the numbers show. */
function PieModal({
  c,
  share,
  color,
  total,
  parts,
  onClose,
}: {
  c: ReturnType<typeof collectionsView>[number];
  share: number;
  color: string;
  total: number;
  parts: { name: string; sold: number; color: string }[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [pull, setPull] = useState<string | null>(null);
  // the slice slides out a moment after the pie appears, so the cut is seen
  useEffect(() => {
    const t = window.setTimeout(() => setPull(c.name), 70);
    return () => window.clearTimeout(t);
  }, [c.name]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    ref.current?.focus();
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const top = [...c.designs]
    .filter((d) => d.added > 0)
    .sort((a, b) => b.sold - a.sold)
    .slice(0, 3);
  return (
    <>
      <button
        type="button"
        className="pie-scrim link-btn"
        aria-label="Close details"
        onClick={onClose}
      />
      <div
        className="pie-modal glass-strong"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pie-modal-title"
        tabIndex={-1}
        ref={ref}
      >
        <header className="pie-modal-head">
          <span className="pie-modal-dot" style={{ background: color }} />
          <h3 id="pie-modal-title">{c.name}</h3>
          <button
            type="button"
            className="link-btn pie-close"
            onClick={onClose}
            aria-label={`Close ${c.name}`}
          >
            <X size={16} />
          </button>
        </header>
        <div className="pie-modal-body">
          <div className="pie-modal-pie">
            <CollectionPie parts={parts} total={total} active={pull} size={220} />
          </div>
          <div className="pie-detail">
            <p className="pie-share">
              <strong>{share.toFixed(1)}%</strong>
              <span>of all pieces sold</span>
            </p>
            <div className="pie-metrics">
              <div>
                <small>Sold</small>
                <strong>{n(c.sold)}</strong>
                <em>of {n(c.added)}</em>
              </div>
              <div>
                <small>Sales</small>
                <strong>{money(c.value)}</strong>
              </div>
              <div>
                <small>Yesterday</small>
                <strong>{c.yesterday}</strong>
              </div>
              <div>
                <small>Price</small>
                <strong>Rs {n(c.price)}</strong>
              </div>
              <div>
                <small>Launched</small>
                <strong>{launchedLabel(c.launched)}</strong>
              </div>
              <div>
                <small>Left in stock</small>
                <strong>{n(c.available)}</strong>
              </div>
            </div>
            <div
              className="pie-soldbar"
              role="img"
              aria-label={`${c.soldPct}% of this collection is sold`}
            >
              <span style={{ width: `${Math.min(100, c.soldPct)}%` }} />
            </div>
            <small className="pie-sold-note">
              {c.soldPct}% sold{c.slow ? " · slow" : ""}
            </small>
            {top.length > 0 && (
              <>
                <h4 className="panel-h">Top designs</h4>
                <ul className="pie-top">
                  {top.map((d) => (
                    <li key={d.code}>
                      <span>{d.code}</span>
                      <strong>{n(d.sold)} sold</strong>
                      <small>
                        {d.added
                          ? `${Math.round((d.sold / d.added) * 100)}% of ${n(d.added)}`
                          : "not live"}
                      </small>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

/** The collections as one pie: each slice is that collection's share of the pieces sold. A slice opens the cut-pie modal. */
function CollectionShare({ cols }: { cols: ReturnType<typeof collectionsView> }) {
  const [openName, setOpenName] = useState<string | null>(null);
  const total = cols.reduce((s, c) => s + c.sold, 0);
  if (!total) return null;
  const named = cols.slice(0, COL_COLORS.length).map((c, i) => ({
    name: c.name,
    sold: c.sold,
    color: COL_COLORS[i] ?? "var(--plum)",
  }));
  const rest = cols.slice(COL_COLORS.length).reduce((s, c) => s + c.sold, 0);
  const parts = rest > 0 ? [...named, { name: "Other", sold: rest, color: "rgba(35,31,32,.3)" }] : named;
  const openCol = openName ? cols.find((c) => c.name === openName) : undefined;
  const openPart = openName ? parts.find((p) => p.name === openName) : undefined;
  return (
    <>
      <Card
        title="Share of collections"
        tone="saffron"
        meta={`${cols.length} collections · tap a slice`}
      >
        <div className="col-share">
          <CollectionPie parts={parts} total={total} onPick={(name) => setOpenName(name)} />
          <ul className="col-legend">
            {parts.map((p) => (
              <li key={p.name}>
                <button
                  type="button"
                  className="col-legend-btn link-btn"
                  disabled={p.name === "Other"}
                  onClick={() => p.name !== "Other" && setOpenName(p.name)}
                  aria-label={
                    p.name === "Other"
                      ? `Other: ${Math.round((p.sold / total) * 100)}%`
                      : `${p.name}: ${Math.round((p.sold / total) * 100)}% of pieces sold. Open details.`
                  }
                >
                  <i style={{ background: p.color }} />
                  <span>{p.name}</span>
                  <strong>{Math.round((p.sold / total) * 100)}%</strong>
                  <small>{n(p.sold)} sold</small>
                </button>
              </li>
            ))}
          </ul>
        </div>
      </Card>
      {openCol && openPart && (
        <PieModal
          c={openCol}
          share={(openCol.sold / total) * 100}
          color={openPart.color}
          total={total}
          parts={parts}
          onClose={() => setOpenName(null)}
        />
      )}
    </>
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
  const totals = cols.reduce(
    (s, c) => ({
      sold: s.sold + c.sold,
      added: s.added + c.added,
      yday: s.yday + c.yesterday,
      left: s.left + c.available,
    }),
    { sold: 0, added: 0, yday: 0, left: 0 },
  );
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
        meta="joined low to high price · tap a point"
      >
        <PriceScatter
          rows={cols.map((c) => ({ name: c.name, price: c.price, sold: c.sold }))}
          onPick={(name) => open("r-collections", name)}
        />
        <p className="chart-note">
          Points run from the lowest price to the highest. Higher up is moving faster.
        </p>
      </Card>
      <Card title="All collections" tone="saffron" meta="tap a row to open">
        <div className="col-table-wrap">
          <table className="report-table col-table">
            <caption className="sr-only">
              Collections: price, pieces sold, share sold, sold yesterday and left in stock
            </caption>
            <thead>
              <tr>
                <th scope="col">Collection</th>
                <th scope="col">Price</th>
                <th scope="col">Sold</th>
                <th scope="col">Sold %</th>
                <th scope="col">Yesterday</th>
                <th scope="col">Left</th>
              </tr>
            </thead>
            <tbody>
              {cols.map((c) => (
                <tr
                  key={c.name}
                  tabIndex={0}
                  data-inner=""
                  onClick={() => open("r-collections", c.name)}
                  onKeyDown={(e) => e.key === "Enter" && open("r-collections", c.name)}
                >
                  <td>
                    <strong className="col-name">{c.name}</strong>
                    <span className="flag-chips">
                      {c.yesterday > 0 && <em className="good-chip">+{c.yesterday} yday</em>}
                      {c.slow && <em className="warn-chip">slow</em>}
                    </span>
                    <small className="col-since">since {launchedLabel(c.launched)}</small>
                  </td>
                  <td>Rs {n(c.price)}</td>
                  <td>
                    {n(c.sold)} of {n(c.added)}
                  </td>
                  <td>
                    <span className="col-pct">
                      <i style={{ width: `${Math.min(100, Math.max(0, c.soldPct))}%` }} />
                      {c.soldPct}%
                    </span>
                  </td>
                  <td>{c.yesterday ? `+${n(c.yesterday)}` : "–"}</td>
                  <td>{n(c.available)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="total">
                <td>All collections</td>
                <td>–</td>
                <td>
                  {n(totals.sold)} of {n(totals.added)}
                </td>
                <td>–</td>
                <td>{totals.yday ? `+${n(totals.yday)}` : "–"}</td>
                <td>{n(totals.left)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <p className="col-scroll-hint">Swipe the table sideways to see price, sold and left.</p>
      </Card>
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
        meta="pieces in stock · tap a category"
      >
        {!s.categories.length && (
          <NotLiveBlock
            source={fs["stockByCategory"]}
            what="Stock by category follows Rasheed's own category list, which is not in Shopify yet."
          />
        )}
        {s.categories.length > 0 && (
          <p className="live-key">
            <span>
              <i className="live-gradient" /> purple: live on the website
            </span>
            <span>
              <i className="live-pale" /> grey: in stock, not live yet
            </span>
          </p>
        )}
        {s.categories.map((c) => {
          const livePct = c.qty ? Math.min(100, (c.liveOnWebsite / c.qty) * 100) : 0;
          return (
            <button
              type="button"
              className="stock-row cat live-row"
              key={c.category}
              data-zoom=""
              onClick={() => open("r-stock", c.category)}
              aria-label={`${c.category}: ${n(c.qty)} pieces in stock, ${n(c.liveOnWebsite)} live on the website. Open this category.`}
            >
              <span>{c.category.toLowerCase()}</span>
              <div className="bar-list-track live-track">
                <span className="live-stock" style={{ width: `${(c.qty / maxCat) * 100}%` }}>
                  <i style={{ width: `${livePct}%` }} />
                </span>
              </div>
              <strong>{n(c.qty)}</strong>
              <em>{n(c.liveOnWebsite)} live</em>
            </button>
          );
        })}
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

function CategoryBody({
  c,
  onAll,
}: {
  c: ReportData["stockByCategory"][number];
  onAll: () => void;
}) {
  const livePct = c.qty ? Math.min(100, (c.liveOnWebsite / c.qty) * 100) : 0;
  const notLive = Math.max(0, c.qty - c.liveOnWebsite);
  return (
    <>
      <div className="section-metrics">
        <Mini title="Pieces" value={n(c.qty)} />
        <Mini title="Live on website" value={n(c.liveOnWebsite)} />
        <Mini title="Not live yet" value={n(notLive)} tone={notLive > 0 ? "bad" : undefined} />
      </div>
      <div
        className="cat-live"
        role="img"
        aria-label={`${Math.round(livePct)}% of this category is live on the website`}
      >
        <span className="live-stock">
          <i style={{ width: `${livePct}%` }} />
        </span>
        <small>{Math.round(livePct)}% live on the website</small>
      </div>
      <div className="section-metrics">
        <Mini title="SKUs" value={n(c.skus)} />
        <Mini title="Retail value" value={money(c.retail)} />
        <Mini title="After discount" value={money(c.afterDiscount)} />
      </div>
      <p className="panel-note">Pieces in stock, and how many of them show as live in Shopify.</p>
      <button type="button" className="link-btn" onClick={onAll}>
        All categories →
      </button>
    </>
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
  "r-calendar": "Month at a glance",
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
  } else if (panel === "r-calendar") {
    tone = "rose";
    title = `${monthOf(r.reportDate)} at a glance`;
    body = (
      <>
        <SalesCalendar
          weeks
          days={r.daily.map((d) => ({ date: d.date, value: d.value }))}
          onPick={(d) => open("r-days", d)}
        />
        <h3 className="panel-h">Every day</h3>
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
    const cat = row ? r.stockByCategory.find((c) => c.category === row) : undefined;
    title = cat ? cat.category.charAt(0).toUpperCase() + cat.category.slice(1) : "Stock, GTech and website";
    body = cat ? (
      <CategoryBody c={cat} onAll={() => open("r-stock")} />
    ) : (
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
