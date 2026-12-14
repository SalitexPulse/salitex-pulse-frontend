// Ahmed's view, built on the portal's glass backbone with the behaviour of his own dashboard (Round 2 · T16):
// three LIVE cards from the STL server's /api/pulse (fabric age, warehouse days, capital blocked), honest locked
// cards for what is not connected yet, his alerts, and "Your rules" (limits he owns, with a live preview).
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  Scissors,
  Warehouse,
  Coins,
  Wallet,
  Package,
  Store,
  RefreshCcw,
  Gauge as GaugeIcon,
  TriangleAlert,
  Lock,
  SlidersHorizontal,
  Moon,
  Sunrise,
  MessageCircle,
  Database,
  Minus,
  Plus,
  ArrowUpRight,
  CheckCircle2,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { business } from "@/data/business";
import { money, ownerQuery } from "@/data/queries";
import {
  saveOwnerSettings,
  type OwnerPulse,
  type OwnerSettings,
  type OwnerLimit,
  type OwnerAlert,
  type TrendPoint,
} from "@/data/owner";
import { useOwner, useLayerActions } from "./hooks";
import { useChanged } from "./motion";
import { Card, BarList } from "./visuals";
import { Donut, DotStrip, Sparkline } from "./graphics";
import { Odometer } from "./odometer";
import { ago } from "./freshness";
import { Security } from "./auth";
import { RailShell } from "./rail";

/* ── colours: one job each (same system as Basit's view) ── */
const GOOD = "var(--good)";
const BAD = "var(--bad)";
export const CAP_COLORS: Record<string, string> = {
  fabric: "#c98a0c",
  vendor: "#6d3a86",
  warehouse: "#1e6b58",
  online: "#c2185b",
  outlet: "#e8799f",
  laam: "#2f3f86",
};
const metres = (n: number) => `${Math.round(n).toLocaleString("en-US")} m`;
const lakh = (n: number) => (n / 1e5).toFixed(1);
const crore = (n: number) => (n / 1e7).toFixed(2);

/* ── the cards that wait for GTech data ── */
export type LaterKey = "pnl" | "finished" | "outlets" | "cycle" | "speed";
export const LATER: {
  key: LaterKey;
  title: string;
  icon: LucideIcon;
  tone: string;
  phase: "NEXT" | "LATER";
  needs: string;
}[] = [
  {
    key: "pnl",
    title: "Bought · sold · kept",
    icon: Wallet,
    tone: "rose",
    phase: "NEXT",
    needs: "Sales, purchases and expenses from GTech",
  },
  {
    key: "finished",
    title: "Finished-goods age",
    icon: Package,
    tone: "plum",
    phase: "NEXT",
    needs: "Finish date and first sale date in GTech",
  },
  {
    key: "outlets",
    title: "Outlets",
    icon: Store,
    tone: "emerald",
    phase: "NEXT",
    needs: "Outlet sales through GTech POS",
  },
  {
    key: "cycle",
    title: "Cash cycle",
    icon: RefreshCcw,
    tone: "indigo",
    phase: "LATER",
    needs: "Dates at every step, plus payments",
  },
  {
    key: "speed",
    title: "Process speed",
    icon: GaugeIcon,
    tone: "saffron",
    phase: "LATER",
    needs: "A date at each step, and your definition",
  },
];

/* ───────────────────────── small building blocks ───────────────────────── */
function Figure({ label: l, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <div className="fig">
      <b className={bad ? "bad" : ""}>{value}</b>
      <small>{l}</small>
    </div>
  );
}
function Tag({ tone, children }: { tone: "good" | "watch" | "bad"; children: ReactNode }) {
  return <span className={`tag-chip ${tone}`}>{children}</span>;
}
function NotConnected({ what }: { what: string }) {
  return <p className="muted">Waiting for {what} from GTech.</p>;
}
function LiveBadge() {
  return <span className="live-badge">LIVE</span>;
}

export function WarehouseBar({ w }: { w: OwnerPulse["cards"]["warehouse"] }) {
  const max = Math.max(w.limit * 3, w.oldestDays + 2);
  const pct = (v: number) => `${Math.min(100, (v / max) * 100)}%`;
  const over = w.oldestDays > w.limit;
  return (
    <div className="wbar-block">
      <div className="wbar-wrap">
        <span className="wbar-limit" style={{ left: pct(w.limit) }}>
          your limit {w.limit} d
        </span>
        <div className="wbar-track">
          <span
            className="wbar-fill anim-grow"
            style={{ width: pct(w.oldestDays), background: over ? BAD : GOOD }}
          />
          <span className="wbar-mark" style={{ left: pct(w.limit) }} />
        </div>
      </div>
      <div className="wbands">
        {w.bands.map((b, i) => (
          <div key={b.label} className={i === 0 ? "good" : i === 1 ? "watch" : "bad"}>
            <b>{b.count}</b>
            <small>{b.label}</small>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CapitalDonut({
  cap,
  size = 116,
}: {
  cap: OwnerPulse["cards"]["capital"];
  size?: number;
}) {
  const parts = cap.parts.filter((p) => p.valueRs > 0);
  return (
    <div className="capital-donut">
      <Donut
        size={size}
        stroke={17}
        parts={parts.map((p) => ({
          value: p.valueRs,
          color: CAP_COLORS[p.key] ?? "#999",
          label: p.label,
        }))}
        center={crore(cap.totalRs)}
        sub="Rs crore"
      />
      <ul>
        {parts.map((p) => (
          <li key={p.key}>
            <i style={{ background: CAP_COLORS[p.key] ?? "#999" }} />
            <span>{p.label}</span>
            <strong>{Math.round(p.share * 100)}%</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ───────────────────────── Overview (layer 1) ───────────────────────── */
export function OwnerOverview() {
  const { data } = useOwner();
  const { open } = useLayerActions();
  const p = data.pulse;
  const c = p.cards;
  const f = c.fabric;
  const w = c.warehouse;
  const cap = c.capital;
  const fFlash = useChanged("owner:fabric", f.connected ? `${f.red}/${f.total}` : "");
  const wFlash = useChanged("owner:warehouse", w.connected ? w.oldestDays : "");
  const cFlash = useChanged("owner:capital", cap.connected ? cap.totalRs : "");
  const fabricAlerts = data.alerts.filter((a) => a.rule === "fabric_over").length;
  const whAlert = data.alerts.find((a) => a.rule === "warehouse_over");
  return (
    <div className="dashboard-main saffron owner-view">
      {(fabricAlerts > 0 || whAlert) && (
        <div className="alert-pills anim-in" style={{ "--i": 0 } as React.CSSProperties}>
          {fabricAlerts > 0 && (
            <button type="button" className="alert-pill bad" onClick={() => open("fabric")}>
              <TriangleAlert size={14} />
              {fabricAlerts} fabric {fabricAlerts === 1 ? "lot" : "lots"} past {f.limit} days
            </button>
          )}
          {whAlert && (
            <button type="button" className="alert-pill watch" onClick={() => open("warehouse")}>
              <TriangleAlert size={14} />
              {whAlert.title}
            </button>
          )}
        </div>
      )}
      <div className="owner-grid">
        <Card
          title="Fabric age"
          tone="saffron"
          meta={<LiveBadge />}
          className={fFlash ? "anim-flash" : ""}
          onClick={() => open("fabric")}
        >
          <div className="owner-icon">
            <Scissors />
          </div>
          {f.connected ? (
            <>
              <div className="owner-figures">
                <Figure
                  label={`lots past ${f.limit} days`}
                  value={`${f.red} of ${f.total}`}
                  bad={f.red > 0}
                />
                <Figure label="at risk" value={money(f.redValueRs)} />
              </div>
              <DotStrip
                max={60}
                groups={[
                  { n: f.total - f.red, color: GOOD, label: `${f.limit} days or less` },
                  { n: f.red, color: BAD, label: "Red" },
                ]}
              />
              {f.oldest && (
                <p className="oldest-line">
                  Oldest <strong>{f.oldest.id}</strong> · {f.oldest.fabric} ·{" "}
                  <strong className={f.oldest.red ? "bad" : ""}>{f.oldest.days} days</strong>
                </p>
              )}
            </>
          ) : (
            <NotConnected what="fabric store lots" />
          )}
        </Card>
        <Card
          title="Warehouse days"
          tone="emerald"
          meta={<LiveBadge />}
          className={wFlash ? "anim-flash" : ""}
          onClick={() => open("warehouse")}
        >
          <div className="owner-icon">
            <Warehouse />
          </div>
          {w.connected ? (
            <>
              <div className="owner-figures">
                <Figure
                  label="oldest stock"
                  value={`${w.oldestDays} days`}
                  bad={w.oldestDays > w.limit}
                />
                <Figure
                  label={`items past ${w.limit} days`}
                  value={`${w.over} of ${w.count}`}
                  bad={w.over > 0}
                />
              </div>
              <WarehouseBar w={w} />
            </>
          ) : (
            <NotConnected what="warehouse stock" />
          )}
        </Card>
        <Card
          title="Capital blocked"
          tone="indigo"
          meta={<LiveBadge />}
          className={cFlash ? "anim-flash" : ""}
          onClick={() => open("capital")}
        >
          <div className="owner-icon">
            <Coins />
          </div>
          {cap.connected ? (
            <>
              <div className="owner-figures">
                <Figure label="tied up in stock" value={`Rs ${crore(cap.totalRs)} Cr`} />
              </div>
              <CapitalDonut cap={cap} />
            </>
          ) : (
            <NotConnected what="stock values" />
          )}
        </Card>
      </div>
      <section className="coming-next">
        <div className="coming-title">
          <h3>Coming next</h3>
          <span>unlocks as GTech data is connected</span>
        </div>
        <div className="locked-grid">
          {LATER.map((l, i) => (
            <button
              key={l.key}
              type="button"
              className={`locked-card anim-in ${l.tone}`}
              style={{ "--i": 3 + i } as React.CSSProperties}
              onClick={() => open(l.key)}
            >
              <span className="locked-top">
                <span className="locked-icon">
                  <l.icon size={18} />
                </span>
                <span className="phase-chip">{l.phase}</span>
              </span>
              <h4>{l.title}</h4>
              <p>
                <Lock size={12} />
                {l.needs}
              </p>
            </button>
          ))}
        </div>
      </section>
      <p className="owner-foot">
        Salitex Pulse · STL · Confidential · sample data, not Salitex numbers
      </p>
    </div>
  );
}

/* ───────────────────────── panel bodies (used by the page AND the slide-in panel) ───────────────────────── */
function RulesLink({ text }: { text: string }) {
  const navigate = useNavigate();
  const { close } = useLayerActions();
  return (
    <button
      type="button"
      className="limit-note"
      onClick={() => {
        close();
        void navigate({ to: "/settings", search: {} });
      }}
    >
      <SlidersHorizontal size={16} />
      {text}
      <span>Change</span>
    </button>
  );
}
function Trend({
  points,
  color,
  format,
}: {
  points: TrendPoint[];
  color: string;
  format?: (v: number) => string;
}) {
  return (
    <div className="trend-card">
      <p>Last 30 days · sample</p>
      <Sparkline points={points} color={color} format={format} />
    </div>
  );
}
const DayBar = ({ d, max, red }: { d: number; max: number; red: boolean }) => (
  <span className="day-bar">
    <span
      className="anim-grow"
      style={{ width: `${Math.max(4, (d / max) * 56)}px`, background: red ? BAD : GOOD }}
    />
    <em>{d}</em>
  </span>
);
function Source({ sample, children }: { sample: boolean; children: ReactNode }) {
  return (
    <p className="source-note">
      {children}
      {sample ? " Sample data." : ""}
    </p>
  );
}

export function FabricBody() {
  const { data } = useOwner();
  const f = data.pulse.cards.fabric;
  if (!f.connected) return <WaitingNote needs="Fabric receipts with dates (GTech fabric store)" />;
  const max = f.lots[0]?.days || 1;
  return (
    <>
      <div className="chip-row">
        <Tag tone={f.red ? "bad" : "good"}>
          {f.red} red · {metres(f.redMetres)}
        </Tag>
        <Tag tone="watch">{money(f.redValueRs)} at risk</Tag>
        <Tag tone="good">{metres(f.totalMetres)} in store</Tag>
      </div>
      <RulesLink text={`Red after ${f.limit} days`} />
      <Trend points={data.trends.fabric_red} color={BAD} />
      <div className="table-wrap">
        <table className="pulse-table">
          <thead>
            <tr>
              <th>Lot</th>
              <th>Fabric</th>
              <th className="r">Metres</th>
              <th className="r">Value</th>
              <th className="r">Days</th>
            </tr>
          </thead>
          <tbody>
            {f.lots.map((l) => (
              <tr key={l.id} className={l.red ? "row-red" : ""}>
                <td>
                  <strong>{l.id}</strong>
                </td>
                <td>{l.fabric}</td>
                <td className="r">{Math.round(l.metres).toLocaleString("en-US")}</td>
                <td className="r">{lakh(l.valueRs)} L</td>
                <td className={`r ${l.red ? "bad" : ""}`}>
                  <DayBar d={l.days} max={max} red={l.red} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Source sample={data.pulse.sample}>
        From GTech fabric receipts. Days are counted on Karachi dates; a lot received today is day
        0.
      </Source>
    </>
  );
}

export function WarehouseBody() {
  const { data } = useOwner();
  const w = data.pulse.cards.warehouse;
  if (!w.connected) return <WaitingNote needs="Dated stock movements by location (GTech)" />;
  const max = w.oldestDays || 1;
  return (
    <>
      <WarehouseBar w={w} />
      <RulesLink text={`Alarm after ${w.limit} days`} />
      <Trend
        points={data.trends.warehouse_oldest_days}
        color="var(--saffron)"
        format={(v) => `${Math.round(v)} d`}
      />
      <div className="table-wrap">
        <table className="pulse-table">
          <thead>
            <tr>
              <th>Item</th>
              <th>Article</th>
              <th className="r">Qty</th>
              <th className="r">Value</th>
              <th className="r">Days</th>
            </tr>
          </thead>
          <tbody>
            {w.items.slice(0, 40).map((x) => (
              <tr key={x.id}>
                <td>
                  <strong>{x.id}</strong>
                </td>
                <td>{x.name}</td>
                <td className="r">{x.qty}</td>
                <td className="r">{lakh(x.valueRs)} L</td>
                <td className={`r ${x.over ? "bad" : ""}`}>
                  <DayBar d={x.days} max={max} red={x.over} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {w.items.length > 40 && <p className="muted">Oldest 40 of {w.items.length} shown.</p>}
      <Source sample={data.pulse.sample}>
        The warehouse is a transit point: every day stock sits here is capital blocked. From GTech
        stock by location.
      </Source>
    </>
  );
}

export function CapitalBody() {
  const { data } = useOwner();
  const cap = data.pulse.cards.capital;
  if (!cap.connected) return <WaitingNote needs="Cost price of stock in GTech" />;
  return (
    <>
      <CapitalDonut cap={cap} size={140} />
      <Trend
        points={data.trends.capital_total}
        color="var(--indigo)"
        format={(v) => `${crore(v)} Cr`}
      />
      <div className="table-wrap">
        <table className="pulse-table">
          <thead>
            <tr>
              <th>Stage</th>
              <th className="r">Value</th>
              <th className="r">Share</th>
              <th className="r">Avg days</th>
            </tr>
          </thead>
          <tbody>
            {cap.parts.map((p) => (
              <tr key={p.key}>
                <td>
                  <i className="stage-dot" style={{ background: CAP_COLORS[p.key] }} />
                  {p.label}
                </td>
                {p.connected && p.valueRs > 0 ? (
                  <>
                    <td className="r">{money(p.valueRs)}</td>
                    <td className="r">{Math.round(p.share * 100)}%</td>
                    <td className="r">{p.avgDays}</td>
                  </>
                ) : (
                  <td colSpan={3} className="r muted">
                    {p.connected ? "nothing recorded yet" : "not connected yet"}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Source sample={data.pulse.sample}>
        Value at cost, from GTech. Avg days are weighted by value.
      </Source>
    </>
  );
}

export function WaitingNote({ needs, phase }: { needs: string; phase?: "NEXT" | "LATER" }) {
  return (
    <div className="waiting-note anim-in">
      <p>
        <Lock size={16} />
        Comes {phase === "LATER" ? "later" : phase === "NEXT" ? "next" : "once connected"}
      </p>
      <p>Needs: {needs}.</p>
      <p className="muted">
        We show nothing here until real numbers arrive, so you never see a guessed figure.
      </p>
    </div>
  );
}

/** What a locked card will become: clearly labelled SAMPLE preview, never presented as real. */
export function LockedBody({ k }: { k: LaterKey }) {
  const l = LATER.find((x) => x.key === k)!;
  return (
    <>
      <WaitingNote needs={l.needs} phase={l.phase} />
      <div className="sample-preview">
        <span className="chip sample-chip">SAMPLE PREVIEW</span>
        {k === "pnl" && (
          <BarList
            rows={[
              { key: "Bought", v: business.bought },
              { key: "Sold", v: business.sold },
              { key: "Expenses", v: business.expenses },
              { key: "Kept", v: business.kept },
            ]}
            valueKey="v"
            format={(n) => money(n)}
          />
        )}
        {k === "finished" && <BarList rows={business.age} />}
        {k === "outlets" && (
          <BarList rows={business.outlets} valueKey="sales" format={(n) => money(n)} />
        )}
        {k === "cycle" && (
          <p className="preview-big">
            {business.cashCycle} <small>days from fabric to cash</small>
          </p>
        )}
        {k === "speed" && (
          <BarList rows={business.process} valueKey="days" format={(n) => `${n} days`} />
        )}
        <p className="source-note">Real numbers appear once this card is connected to GTech.</p>
      </div>
    </>
  );
}

/* ───────────────────────── department screens (pages) ───────────────────────── */
export function OwnerSection({ screen }: { screen: string }) {
  const { open } = useLayerActions();
  const titles: Record<string, string> = {
    fabric: "Fabric age",
    warehouse: "Warehouse days",
    capital: "Capital blocked",
  };
  const tones: Record<string, string> = {
    fabric: "saffron",
    warehouse: "emerald",
    capital: "indigo",
  };
  const later = LATER.find((l) => l.key === (screen === "process" ? "speed" : screen));
  const title = titles[screen] ?? "Overview";
  const tone = tones[screen] ?? "saffron";
  if (later)
    return (
      <div className={`section-content ${later.tone}`}>
        <div className="section-title">
          <h2>{later.title}</h2>
          <span className="chip">{later.phase === "NEXT" ? "Next" : "Later"}</span>
        </div>
        <Card title={later.title} tone={later.tone}>
          <LockedBody k={later.key} />
        </Card>
      </div>
    );
  return (
    <div className={`section-content ${tone}`}>
      <div className="section-title">
        <h2>{title}</h2>
        <button type="button" className="chip chip-button" onClick={() => open(screen)}>
          Open as panel <ArrowUpRight size={12} />
        </button>
      </div>
      <Card title={title} tone={tone} meta={<LiveBadge />}>
        {screen === "fabric" && <FabricBody />}
        {screen === "warehouse" && <WarehouseBody />}
        {screen === "capital" && <CapitalBody />}
      </Card>
    </div>
  );
}

/* ───────────────────────── Alerts ───────────────────────── */
export function OwnerAlertsList({
  alerts,
  onOpen,
}: {
  alerts: OwnerAlert[];
  onOpen: (card: string) => void;
}) {
  if (!alerts.length)
    return (
      <div className="empty-alerts">
        <CheckCircle2 size={22} />
        <p>Nothing needs you right now.</p>
      </div>
    );
  return (
    <div>
      {alerts.map((a, i) => (
        <article
          key={a.id}
          className="record-card alert-card anim-in"
          style={{ "--i": Math.min(i, 8) } as React.CSSProperties}
          role="button"
          tabIndex={0}
          onClick={() => onOpen(a.card)}
          onKeyDown={(e) => {
            if (e.key === "Enter") onOpen(a.card);
          }}
        >
          <header>
            <strong>
              <i className={`sev ${a.severity}`} />
              {a.title}
            </strong>
            <span>{ago(a.openedAt)}</span>
          </header>
          <small>{a.body}</small>
        </article>
      ))}
    </div>
  );
}
export function OwnerAlertsScreen() {
  const { data } = useOwner();
  const { open } = useLayerActions();
  return (
    <div className="section-content rose">
      <div className="section-title">
        <h2>Needs attention</h2>
        <span className="chip">{data.alerts.length} open</span>
      </div>
      <Card title="Alerts" tone="rose" meta="Newest first">
        <OwnerAlertsList alerts={data.alerts} onOpen={(card) => open(card)} />
      </Card>
    </div>
  );
}

/* ───────────────────────── Your rules ───────────────────────── */
const LIMITS: { k: OwnerLimit; title: string; tag?: string }[] = [
  { k: "fabricDays", title: "Fabric turns red after", tag: "your rule" },
  { k: "warehouseDays", title: "Warehouse stock alarm after" },
  { k: "finishedDays", title: "Finished goods red after", tag: "next phase" },
  { k: "outletStockDays", title: "Outlet stock red above", tag: "next phase" },
];

/** − value + . Tap = one step. Press and hold = keeps stepping, faster after a moment. */
export function Stepper({
  value,
  onChange,
  label: aria,
  min = 1,
  max = 365,
  unit = "day",
  units = "days",
  places = 3,
}: {
  value: number;
  onChange: (n: number) => void;
  label: string;
  min?: number;
  max?: number;
  unit?: string;
  units?: string;
  places?: number;
}) {
  const v = useRef(value);
  v.current = value;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const step = (d: number) => {
    const n = Math.min(max, Math.max(min, v.current + d));
    if (n !== v.current) {
      v.current = n;
      onChange(n);
    }
  };
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const hold = (d: number) => {
    step(d);
    let wait = 420;
    const loop = () => {
      step(d);
      wait = Math.max(55, wait * 0.8);
      timer.current = setTimeout(loop, wait);
    };
    timer.current = setTimeout(loop, wait);
  };
  useEffect(() => stop, []);
  const btn = (d: number) => ({
    className: "step-btn",
    type: "button" as const,
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.button === 0) {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        hold(d);
      }
    },
    onPointerUp: stop,
    onPointerCancel: stop,
    onLostPointerCapture: stop,
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0) step(d); // keyboard Enter / Space
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  return (
    <div className="stepper" role="group" aria-label={aria}>
      <button {...btn(-1)} disabled={value <= min} aria-label={`Less: ${aria}`}>
        <Minus size={16} strokeWidth={2.4} />
      </button>
      <span className="stepper-value">
        <Odometer value={value} places={places} className="odo-big" />
        <small>{value === 1 ? unit : units}</small>
      </span>
      <button {...btn(1)} disabled={value >= max} aria-label={`More: ${aria}`}>
        <Plus size={16} strokeWidth={2.4} />
      </button>
    </div>
  );
}

/** What the limit does, live: one dot per lot/item, red when past the limit. Recolours as Ahmed taps. */
function Preview({ k, limit, pulse }: { k: OwnerLimit; limit: number; pulse: OwnerPulse }) {
  const c = pulse.cards;
  const src =
    k === "fabricDays" && c.fabric.connected
      ? { rows: c.fabric.lots, noun: ["lot", "lots"], what: "red" }
      : k === "warehouseDays" && c.warehouse.connected
        ? { rows: c.warehouse.items, noun: ["item", "items"], what: "past the limit" }
        : null;
  if (!src) return <p className="muted">Preview appears once this card is connected.</p>;
  const rows = src.rows.slice(0, 60);
  const red = src.rows.filter((r) => r.days > limit).length;
  return (
    <div className="preview-row">
      <div className="pv-dots" aria-hidden="true">
        {rows.map((r, i) => (
          <span
            key={r.id}
            className={`pv-dot ${r.days > limit ? "red" : ""}`}
            style={{ transitionDelay: `${i * 9}ms` }}
          />
        ))}
      </div>
      <p>
        <Odometer value={red} places={2} className={`odo-small ${red ? "bad" : "good"}`} />
        <span>
          of {src.rows.length} {src.rows.length === 1 ? src.noun[0] : src.noun[1]} {src.what}
        </span>
      </p>
    </div>
  );
}

export function RuleSection({
  title,
  icon: Icon,
  i,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  i: number;
  children: ReactNode;
}) {
  return (
    <section
      className="glass-card rules-section anim-in"
      style={{ "--i": i } as React.CSSProperties}
    >
      <h3>
        {Icon && <Icon size={16} />}
        {title}
      </h3>
      {children}
    </section>
  );
}

export function OwnerRules() {
  const { data } = useOwner();
  const queryClient = useQueryClient();
  const saved = data.settings.settings;
  const [s, setS] = useState<OwnerSettings>(saved);
  const [orig, setOrig] = useState<OwnerSettings>(saved);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const dirty = JSON.stringify(s) !== JSON.stringify(orig);
  const put = <K extends keyof OwnerSettings>(k: K, v: OwnerSettings[K]) =>
    setS((x) => ({ ...x, [k]: v }));
  const p = data.pulse;
  const save = async () => {
    setBusy(true);
    setErr("");
    try {
      const r = await saveOwnerSettings(s);
      setS(r.settings);
      setOrig(r.settings);
      await queryClient.invalidateQueries({ queryKey: ownerQuery.queryKey });
      toast.success("Saved. Your cards use the new limits.");
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Could not save";
      setErr(msg);
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="section-content saffron rules-page">
      <div className="section-title">
        <h2>Your rules</h2>
        <span className="chip">You decide what turns red</span>
      </div>
      <RuleSection title="Limits" i={0}>
        {LIMITS.map((l) => (
          <div key={l.k} className="limit-row">
            <div className="limit-head">
              <div>
                <p>{l.title}</p>
                {l.tag && <small className={l.tag === "your rule" ? "mine" : ""}>{l.tag}</small>}
              </div>
              <Stepper value={s[l.k]} onChange={(v) => put(l.k, v)} label={l.title} />
            </div>
            <Preview k={l.k} limit={s[l.k]} pulse={p} />
          </div>
        ))}
      </RuleSection>
      <RuleSection title="Quiet hours" icon={Moon} i={1}>
        <p className="muted">
          No messages in this window. Anything new waits for the morning. The app itself always
          opens.
        </p>
        <div className="time-row">
          <label>
            From
            <input
              type="time"
              value={s.quietStart}
              onChange={(e) => put("quietStart", e.target.value)}
            />
          </label>
          <label>
            to
            <input
              type="time"
              value={s.quietEnd}
              onChange={(e) => put("quietEnd", e.target.value)}
            />
          </label>
        </div>
      </RuleSection>
      <RuleSection title="Morning brief" icon={Sunrise} i={2}>
        <label className="time-row">
          Send at
          <input
            type="time"
            value={s.morningBrief}
            onChange={(e) => put("morningBrief", e.target.value)}
          />
        </label>
      </RuleSection>
      <RuleSection title="WhatsApp messages" icon={MessageCircle} i={3}>
        {!data.settings.whatsappReady && (
          <p className="setup-note">Being set up by STL. Until then alerts show in the app.</p>
        )}
        <label className="field">
          Number
          <input
            inputMode="tel"
            placeholder="+92 300 1234567"
            value={s.whatsappTo}
            onChange={(e) => put("whatsappTo", e.target.value)}
          />
        </label>
        <label className="switch-row">
          Send alerts and the brief on WhatsApp
          <span className="switch">
            <input
              type="checkbox"
              checked={s.whatsappOn}
              onChange={(e) => put("whatsappOn", e.target.checked)}
            />
            <i />
          </span>
        </label>
      </RuleSection>
      <RuleSection title="Where the numbers come from" icon={Database} i={4}>
        <dl className="source-list">
          <dt>Source</dt>
          <dd>{p.sample ? "Sample data" : p.hasData ? "GTech, read-only" : "Not connected yet"}</dd>
          <dt>Last reading</dt>
          <dd>{p.takenAt ? ago(p.takenAt) : "—"}</dd>
        </dl>
        <p className="muted">Pulse only reads from GTech. It never changes anything in GTech.</p>
      </RuleSection>
      <RuleSection title="Sign-in & devices" i={5}>
        <Security />
      </RuleSection>
      <div className={`save-bar ${dirty ? "show" : ""}`} role="region" aria-label="Unsaved changes">
        <span>{err || "Unsaved changes"}</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => {
            setS(orig);
            setErr("");
          }}
        >
          Undo
        </Button>
        <Button size="sm" className="pulse-button" onClick={() => void save()} disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
    </div>
  );
}

/* ───────────────────────── the right column + the screen router ───────────────────────── */
export function OwnerAttention({
  screen,
  open: railOpen,
  onToggle,
}: {
  screen: string;
  open: boolean;
  onToggle: () => void;
}) {
  const { data } = useOwner();
  const { open } = useLayerActions();
  const navigate = useNavigate();
  const mine = screen === "fabric" ? "fabric" : screen === "warehouse" ? "warehouse" : undefined;
  const alerts = [...data.alerts].sort(
    (a, b) =>
      Number(b.card === mine) - Number(a.card === mine) ||
      Number(b.severity === "red") - Number(a.severity === "red"),
  );
  const isToday = screen === "today";
  return (
    <RailShell
      count={alerts.length}
      screen={screen}
      railOpen={railOpen}
      onToggle={onToggle}
      alerts={
        <>
          {alerts.slice(0, isToday ? 5 : 8).map((a) => (
            <div
              role="button"
              tabIndex={0}
              className="alert-item"
              key={a.id}
              onClick={() => open(a.card)}
              onKeyDown={(e) => {
                if (e.key === "Enter") open(a.card);
              }}
            >
              <span className={`alert-icon ${a.severity === "red" ? "red" : ""}`}>!</span>
              <div className="alert-text">
                {a.title}
                <small>{a.body}</small>
              </div>
            </div>
          ))}
          {alerts.length === 0 && <p className="muted">Nothing needs you right now.</p>}
          {alerts.length > 0 && (
            <Button
              variant="link"
              size="sm"
              className="h-auto px-0 mt-3 text-primary"
              onClick={() => void navigate({ to: "/alerts", search: {} })}
            >
              View all {alerts.length} alerts <ArrowUpRight />
            </Button>
          )}
        </>
      }
      secondary={
        <div className="reports-teaser">
          <small>Your rules</small>
          <h3>Red after {data.pulse.cards.fabric.limit} days</h3>
          <p>Fabric lots · you decide what turns red</p>
          <Button
            size="sm"
            className="pulse-button"
            onClick={() => void navigate({ to: "/settings", search: {} })}
          >
            Change rules
            <ArrowUpRight />
          </Button>
        </div>
      }
    />
  );
}

/** Which of Ahmed's screens to show. Nothing here reads Basit's data. */
export function OwnerScreen({ screen }: { screen: string }) {
  if (screen === "today" || screen === "overview") return <OwnerOverview />;
  if (screen === "alerts") return <OwnerAlertsScreen />;
  if (screen === "settings") return <OwnerRules />;
  return <OwnerSection screen={screen} />;
}
