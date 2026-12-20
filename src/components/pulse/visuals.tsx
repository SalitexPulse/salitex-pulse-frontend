import { markOrigin } from "./zoom";
import type { ReactNode } from "react";
import NumberFlow from "@number-flow/react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ReferenceLine,
  Cell,
  LineChart,
  Line,
} from "recharts";
import { ArrowUpRight } from "lucide-react";
import { FEATURES } from "@/lib/pulse/features";
import { Button } from "@/components/ui/button";
import { money, label } from "@/data/queries";
import { coverState } from "@/data/api";
import { usePulse, type Pulse } from "./hooks";
import { NotLiveBlock } from "./not-live";
import { fieldSource } from "@/lib/pulse/not-live";
import { useAnimateOnce, useChanged } from "./motion";
export function Card({
  title,
  tone = "rose",
  meta,
  children,
  onClick,
  className = "",
}: {
  title: string;
  tone?: string;
  meta?: ReactNode;
  children: ReactNode;
  onClick?: () => void;
  className?: string;
}) {
  return (
    <section
      className={`glass-card ${tone} ${onClick ? "interactive-card" : ""} ${className}`}
      {...(onClick ? { "data-zoom": "" } : {})}
      onClick={
        onClick
          ? (e) => {
              // a tap on a mark inside the card (a bar, a day, a point) opens that mark, never also the whole card
              const mark = (e.target as HTMLElement).closest?.("[data-zoom]");
              if (mark && mark !== e.currentTarget) return;
              onClick();
            }
          : undefined
      }
      onKeyDown={(e) => {
        if (onClick && e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onClick();
        }
      }}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-label={onClick ? `${title} details` : undefined}
    >
      <div className="card-heading">
        <h3>
          <i className="title-marker" />
          {title}
        </h3>
        {meta && <div className="meta">{meta}</div>}
      </div>
      {children}
    </section>
  );
}
export function Ring({ pct }: { pct: number }) {
  return (
    <svg className="metric-ring" viewBox="0 0 60 60" aria-label={`${pct}% of target`}>
      <circle className="ring-track" cx="30" cy="30" r="24" fill="none" strokeWidth="7" />
      <circle
        className="ring-value"
        cx="30"
        cy="30"
        r="24"
        fill="none"
        strokeWidth="7"
        strokeLinecap="round"
        strokeDasharray={`${pct * 1.508} 151`}
        transform="rotate(-90 30 30)"
      />
      <text className="ring-label" x="30" y="33" textAnchor="middle">
        {pct}%
      </text>
    </svg>
  );
}
export function Stat({
  title,
  value,
  unit,
  tone,
  icon,
  foot,
  children,
  onClick,
  index = 0,
}: {
  title: string;
  value: number;
  unit?: string;
  tone: string;
  icon: ReactNode;
  foot: ReactNode;
  children?: ReactNode;
  onClick: () => void;
  index?: number;
}) {
  const flash = useChanged(`tile:${title}`, value);
  return (
    <div
      className={`metric-tile anim-in ${tone} ${flash ? "anim-flash" : ""}`}
      style={{ "--i": Math.min(index, 8) } as React.CSSProperties}
      role="button"
      tabIndex={0}
      aria-label={`${title} details`}
      data-zoom=""
      onClick={onClick}
      onKeyDown={(e) => {
        if (e.key === "Enter") onClick();
      }}
      title={`${value.toLocaleString("en-PK")} ${unit ?? ""} · details →`}
    >
      <div className="eyebrow">
        <span className="metric-icon">{icon}</span>
        {title}
      </div>
      <div className="metric-number">
        <NumberFlow value={value} format={{ maximumFractionDigits: 1, useGrouping: true }} />
        <small>{unit}</small>
      </div>
      <div className="metric-foot">{foot}</div>
      {children}
    </div>
  );
}
export function Spark({ data }: { data: number[] }) {
  return (
    <div className="spark-tile">
      <ResponsiveContainer>
        <LineChart data={data.map((value) => ({ value }))}>
          <Line
            type="linear"
            dataKey="value"
            stroke="var(--section)"
            strokeWidth={1.7}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
function ChartTip({
  active,
  payload,
  label: day,
}: {
  active?: boolean;
  payload?: readonly { value?: string | number; payload?: { day?: string; net?: number } }[];
  label?: string | number;
}) {
  const item = payload?.[0];
  if (!active || !item) return null;
  return (
    <div className="chart-tooltip">
      <strong>
        {item.payload?.day
          ? new Date(`${item.payload.day}T12:00:00`).toLocaleDateString("en", { weekday: "short" })
          : day}{" "}
        · {money(Number(item.value), true)}
      </strong>
      <span>View details →</span>
    </div>
  );
}
export function SalesChart({
  data,
  onClick,
}: {
  data: Pulse["board"]["sales7"];
  onClick: () => void;
}) {
  const animate = useAnimateOnce(1000);
  return (
    <div data-zoom="" className="h-full w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 22, right: 4, bottom: 0, left: 0 }} onClick={onClick}>
          <XAxis
            dataKey="day"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--muted-foreground)", fontSize: 9 }}
            tickFormatter={(s) =>
              new Date(`${s}T12:00:00`).toLocaleDateString("en", { weekday: "short" })
            }
          />
          <YAxis hide domain={[0, 1400000]} />
          <Tooltip cursor={false} content={<ChartTip />} />
          <ReferenceLine y={1200000} stroke="var(--saffron)" strokeDasharray="3 4" />
          <Bar
            dataKey="net"
            radius={[8, 8, 8, 8]}
            maxBarSize={34}
            onClick={(_d: unknown, _i: number, e: React.MouseEvent) =>
              markOrigin(e.currentTarget as unknown as HTMLElement)
            }
            isAnimationActive={animate}
            animationDuration={700}
            animationEasing="ease-out"
          >
            {data.map((v, i) => (
              <Cell
                key={v.day}
                fill={
                  i === data.length - 1
                    ? "var(--primary)"
                    : `color-mix(in oklab, var(--rose-soft) ${45 + i * 7}%, var(--rose-tint))`
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
/** Packed, Dispatched, Delivered, then what is still on the road, then what came back. */
const JOURNEY_ORDER = ["packed", "dispatched", "delivered", "on_the_way", "returned"];
export function Journey({
  data,
  onClick,
}: {
  data: Pulse["board"]["journey"];
  onClick: () => void;
}) {
  return (
    <div>
      {JOURNEY_ORDER.map((key) => data.steps.find((x) => x.key === key))
        .filter((x): x is (typeof data.steps)[number] => x != null)
        .map((s) => (
          <div
            className={`journey-row ${s.key}`}
            key={s.key}
            data-zoom=""
            onClick={onClick}
            title={
              s.count == null
                ? "Not live · PostEx"
                : `${s.count.toLocaleString()} orders · ${s.pct}% · details →`
            }
          >
            <span className="muted">{s.label}</span>
            <div className="journey-track">
              <div className="journey-bar" style={{ width: `${s.pct ?? 0}%` }} />
            </div>
            <strong className={s.key === "returned" ? "bad" : ""}>
              {s.pct == null ? "–" : `${s.pct}%`}
            </strong>
          </div>
        ))}
      <div className="journey-bottom">
        {data.atRisk == null ? (
          <>Returned orders and late deliveries appear here once PostEx is connected</>
        ) : (
          <>
            {data.atRisk} orders at risk of late delivery ·{" "}
            <span className="inline-link">see which →</span>
          </>
        )}
      </div>
    </div>
  );
}
export function BestTable({
  rows,
  onRow,
}: {
  rows: Pulse["bestsellers"]["rows"];
  onRow: (code: string) => void;
}) {
  const { data } = usePulse();
  const { coverRedDays: red, coverAmberDays: amber } = data.settings.settings;
  return (
    <>
      <div className="table-wrap best-table">
        <table className="pulse-table">
          <thead>
            <tr>
              <th>Design</th>
              <th>Sold yesterday</th>
              <th>On hand</th>
              <th>Days of cover</th>
              {FEATURES.sizeChips && <th>Sizes</th>}
              <th>Ads</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr
                key={r.code}
                data-zoom=""
                onClick={(e) => {
                  e.stopPropagation();
                  onRow(r.code);
                }}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onRow(r.code);
                }}
              >
                <td className="design-cell">
                  {r.name}
                  <span className="design-code">{r.code}</span>
                </td>
                <td>{r.soldYesterday}</td>
                <td>{r.onHand}</td>
                <td>
                  <div className="cover">
                    <div className={`cover-track ${coverState(r.cover, red, amber)}`}>
                      <span style={{ width: `${Math.min((r.cover / 20) * 100, 100)}%` }} />
                    </div>
                    <span>{r.cover} days</span>
                  </div>
                </td>
                {FEATURES.sizeChips && (
                  <td>
                    {r.sizes.length > 0 && (
                      <div className="size-chips">
                        {r.sizes.map((s) => (
                          <span
                            key={s.size}
                            className={`size-chip ${s.low ? "low" : ""}`}
                            title={`${s.size}: ${s.onHand} on hand · ${s.cover} days`}
                          >
                            {s.size}
                          </span>
                        ))}
                      </div>
                    )}
                  </td>
                )}
                <td>
                  {r.adsOn == null ? (
                    <span className="ad-chip off" title="Not live · Meta Ads">
                      –
                    </span>
                  ) : (
                    <span className={`ad-chip ${r.adsOn ? "" : "off"}`}>
                      {r.adsOn ? "On" : "Off"}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="best-list">
        {rows.map((r) => {
          const state = coverState(r.cover, red, amber);
          return (
            <div
              key={r.code}
              className="best-row"
              role="button"
              tabIndex={0}
              data-zoom=""
              onClick={() => onRow(r.code)}
              onKeyDown={(e) => {
                if (e.key === "Enter") onRow(r.code);
              }}
            >
              <div className="best-main">
                <strong>{r.name}</strong>
                <small>{r.code}</small>
                <small>
                  {r.soldYesterday} sold yesterday · {r.onHand} on hand
                </small>
                {FEATURES.sizeChips && r.sizes.length > 0 && (
                  <div className="size-chips">
                    {r.sizes.map((z) => (
                      <span key={z.size} className={`size-chip ${z.low ? "low" : ""}`}>
                        {z.size}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="best-cover">
                <b className={state}>{r.cover} days</b>
                <div className={`cover-track ${state}`}>
                  <span style={{ width: `${Math.min(((r.cover ?? 0) / 20) * 100, 100)}%` }} />
                </div>
                {r.adsOn != null && (
                  <span className={`ad-chip ${r.adsOn ? "" : "off"}`}>
                    Ads {r.adsOn ? "on" : "off"}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
export function BarList({
  rows,
  valueKey = "count",
  onClick,
  format,
}: {
  rows: Record<string, unknown>[];
  valueKey?: string;
  onClick?: (key: string) => void;
  format?: (n: number) => string;
}) {
  const max = Math.max(...rows.map((r) => Number(r[valueKey]) || 0), 1);
  return (
    <div>
      {rows.map((r, i) => (
        <div
          className="bar-list-row"
          key={String(r["key"] ?? r["category"] ?? i)}
          data-zoom=""
          onClick={() => onClick?.(String(r["key"] ?? r["category"]))}
        >
          <span>
            {label(String(r["key"] ?? r["category"]))}
            {Number(r[valueKey]) < 0 && (
              <small className="returns-note">returns exceeded sales</small>
            )}
          </span>
          <div className="bar-list-track">
            <span style={{ width: `${(Math.max(0, Number(r[valueKey])) / max) * 100}%` }} />
          </div>
          <strong>
            {r[valueKey] === null
              ? "not connected"
              : format
                ? format(Number(r[valueKey]))
                : Number(r[valueKey]).toLocaleString()}
          </strong>
        </div>
      ))}
    </div>
  );
}
export function DetailLink({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <Button
      variant="link"
      size="sm"
      className="inline-link h-auto p-0"
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
    >
      {children}
      <ArrowUpRight size={12} />
    </Button>
  );
}

/** Pieces held that are not live on the website (Shopify "draft"): nobody can buy them. Numbers come from the server. */
export function DraftStock() {
  const { data } = usePulse();
  const d = data.stock.draft;
  const src = fieldSource(data.stock, "draft");
  if (src?.status === "not_live")
    return (
      <Card title="In draft, not for sale" tone="plum">
        <NotLiveBlock
          source={src}
          what="Pieces that nobody can buy yet appear here once the source is connected."
        />
      </Card>
    );
  if (!d || d.pieces == null || d.pieces === 0) return null;
  const max = Math.max(...d.top.map((x) => x.value), 1);
  return (
    <Card
      title="In draft, not for sale"
      tone="plum"
      meta={`${data.stock.sample ? "SAMPLE · " : ""}${d.designs} designs · at retail price`}
    >
      <div className="stock-alert draft-total">
        <strong className="editorial">{d.pieces.toLocaleString("en-PK")}</strong>
        <span>pieces worth {money(d.value)}</span>
      </div>
      {d.top.map((x) => (
        <div className="stock-row draft-row" key={x.code}>
          <span>
            {x.name}
            <em className="design-code">{x.code}</em>
          </span>
          <div className="bar-list-track">
            <span style={{ width: `${(x.value / max) * 100}%` }} />
          </div>
          <strong>{money(x.value)}</strong>
          <em>{x.pieces}</em>
        </div>
      ))}
    </Card>
  );
}
