import {
  ArrowUpRight,
  TrendingUp,
  ShoppingBag,
  Megaphone,
  Package,
  Download,
  Bell,
  CheckCircle2,
  CalendarDays,
  Layers,
  CircleDollarSign,
  Clock,
  ChevronsLeft,
  ChevronsRight,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { downloadReport, type Owner } from "@/data/api";
import { business } from "@/data/business";
import { label, money, lowCover } from "@/data/queries";
import { excel } from "@/lib/pulse/export";
import { usePulse, useLayerActions, useReport } from "./hooks";
import {
  Card,
  Stat,
  Ring,
  Spark,
  SalesChart,
  Journey,
  BestTable,
  BarList,
  DetailLink,
  DraftStock,
} from "./visuals";
import { Security } from "./auth";
import { RailShell } from "./rail";
import { BasitTargets } from "./targets";
import { AdsDaily, CampaignRoas } from "./ads";
import { OwnerAttention, OwnerScreen } from "./owner";
import {
  ReportToday,
  ReportSales,
  ReportAdsTop,
  ReportCollections,
  ReportStock,
  RailChannels,
  SourceChip,
  adsDays,
} from "./report-ui";
import { useQuery } from "@tanstack/react-query";
import { reportAlerts, reportQuery } from "@/data/report";
import { pulseQuery } from "@/data/queries";
import { ReportGate, REPORT_SCREENS } from "./report-gate";
import { NotLiveBlock, NotLivePill } from "./not-live";
import { fieldSource } from "@/lib/pulse/not-live";
import type { FieldSource } from "@/lib/pulse/not-live";
import { notLive } from "@/data/report";
import { ReturnReasons } from "./return-reasons";
import { ReportActions, HistoryButton } from "./report-files";
import { OrderFunnel, ValueTree, funnelSteps } from "./charts";
const DEPARTMENT_CARD: Record<string, string> = {
  ads: "ads",
  bestsellers: "bestsellers",
  stock: "stock",
  fulfilment: "fulfilment",
  complaints: "complaints",
};
type AttentionProps = {
  owner: Owner;
  screen?: string | undefined;
  open?: boolean | undefined;
  onToggle?: (() => void) | undefined;
};
/** The right column. Each owner gets only their own alerts. */
export function Attention(props: AttentionProps) {
  return props.owner.view === "business" ? (
    <OwnerAttention
      screen={props.screen ?? "today"}
      open={props.open ?? false}
      onToggle={props.onToggle ?? (() => {})}
    />
  ) : (
    <BasitAttention screen={props.screen} open={props.open} onToggle={props.onToggle} />
  );
}
function BasitAttention({
  screen = "today",
  open: railOpen = true,
  onToggle,
}: Omit<AttentionProps, "owner">) {
  const { data: report } = useQuery(reportQuery);
  const { data: pulse } = useQuery(pulseQuery);
  const { open } = useLayerActions();
  const mine = DEPARTMENT_CARD[screen];
  const reportsReady = pulse?.reports.reports.filter((r) => r.ready).length;
  const reportsOf = pulse?.reports.reports.length;
  // this department's alerts first, then red before amber: the server's (best-seller cover, draft stock ...) and the report's
  const serverAlerts = (pulse?.alerts.alerts ?? []).map((a) => ({
    id: `s${a.id}`,
    severity: (a.severity === "red" ? "red" : "amber") as "red" | "amber",
    card: a.card,
    title: a.title,
    body: a.body,
  }));
  const alerts = [...serverAlerts, ...(report ? reportAlerts(report) : [])].sort(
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
          {alerts.slice(0, isToday ? 5 : 8).map((a, i) => (
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter") open(a.card);
              }}
              className="alert-item"
              data-zoom=""
              onClick={() => open(a.card)}
              key={`${a.id}-${i}`}
            >
              <span
                className={`alert-icon ${a.severity === "red" ? "red" : a.card === "ads" ? "indigo" : ""}`}
              >
                {a.card === "ads"
                  ? "%"
                  : a.card === "complaints"
                    ? "!"
                    : a.card === "fulfilment"
                      ? "↻"
                      : "!"}
              </span>
              <div className="alert-text">
                {a.title}
                <small>{a.body}</small>
              </div>
            </div>
          ))}
          <Button
            variant="link"
            size="sm"
            className="h-auto px-0 mt-3 text-primary"
            onClick={() => open("alerts")}
          >
            View all {alerts.length} alerts <ArrowUpRight />
          </Button>
        </>
      }
      secondary={
        <>
          <div className="channels-title">
            <h3>Channels</h3>
            <small>sales, {report ? monthName(report.reportDate) : "this month"}</small>
          </div>
          {report ? <RailChannels /> : null}
          <div className="reports-stage">
            <div className="reports-teaser glass-strong">
              <small>Daily reports</small>
              <h3>
                {reportsReady ?? "–"} of {reportsOf ?? "–"} ready
              </h3>
              <p>Yesterday’s numbers · ready to review</p>
              <Button size="sm" className="pulse-button" onClick={() => open("reports")}>
                <Download size={12} />
                Download Excel
              </Button>
            </div>
          </div>
        </>
      }
    />
  );
}
export function Today() {
  return <ReportToday />;
}
export function ReportsList() {
  const { data } = usePulse();
  return (
    <div>
      {data.reports.reports.map((r) => (
        <div className="report-row" key={r.id}>
          <span className="report-index">{String(r.n).padStart(2, "0")}</span>
          <div className="report-name">
            <strong>{r.name}</strong>
            <small>
              {r.sources.join(" · ")}
              {data.reports.sample ? " · sample export" : r.ready ? "" : " · not ready"}
            </small>
          </div>
          <ReportActions id={r.id} name={r.name} sample={data.reports.sample} ready={r.ready} />
        </div>
      ))}
    </div>
  );
}
const monthName = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { month: "long" });
const dayMonth = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });
/** Each owner gets only their own screens (and only their own data). */
export function SectionScreen({ screen, owner }: { screen: string; owner: Owner }) {
  return owner.view === "business" ? (
    <OwnerScreen screen={screen} />
  ) : (
    <BasitScreen screen={screen} />
  );
}
function BasitScreen({ screen }: { screen: string }) {
  return REPORT_SCREENS.includes(screen) ? (
    <ReportGate>
      <BasitScreenBody screen={screen} />
    </ReportGate>
  ) : (
    <BasitScreenBody screen={screen} />
  );
}
function BasitScreenBody({ screen }: { screen: string }) {
  const { data } = usePulse();
  const { open } = useLayerActions();
  const { data: report } = useQuery(reportQuery);
  if (screen === "today") return <Today />;
  const titles: Record<string, string> = {
    sales: "Sales",
    ads: "Ads & marketing",
    bestsellers: "Collections",
    stock: "Stock, at a glance",
    fulfilment: "Orders & delivery",
    complaints: "Customer care",
    reports: "Daily reports",
    settings: "Your settings",
  };
  const tones: Record<string, string> = {
    sales: "rose",
    ads: "indigo",
    bestsellers: "saffron",
    stock: "plum",
    fulfilment: "emerald",
    complaints: "rose",
    reports: "rose",
    settings: "rose",
  };
  const tone = tones[screen] ?? "rose";
  return (
    <div className={`section-content ${tone}`}>
      <div className="section-title">
        <h2>{titles[screen] ?? "Today"}</h2>
        {screen !== "settings" && (
          <span className="chip">
            <Clock size={11} />{" "}
            {screen === "fulfilment" || screen === "complaints"
              ? "Last 30 days"
              : screen === "reports"
                ? dayMonth(data.reports.day)
                : report
                  ? `1–${Number(report.reportDate.slice(8, 10))} ${monthName(report.reportDate)}`
                  : ""}
          </span>
        )}
      </div>
      <div className="section-stack">
        {screen === "sales" && <ReportSales />}
        {screen === "ads" && (
          <>
            <ReportAdsTop />
            <Card
              title="Ad cost every day"
              tone="indigo"
              meta={`Target ${data.settings.settings.adCostTargetPct}%`}
            >
              {notLive(report!, "online[].spend") || notLive(report!, "online[].finalNet") ? (
                <NotLiveBlock
                  source={report!.fieldSources?.["online[].spend"]}
                  what="Ad cost per day appears here once Meta Ads is connected."
                />
              ) : (
                <AdsDaily
                  ads={adsDays(report!, data.settings.settings.adCostTargetPct)}
                  onClick={() => open("ads")}
                />
              )}
            </Card>
            <Card title="Campaign performance" tone="indigo" meta="ROAS">
              {fieldSource(data.ads, "all")?.status === "not_live" ? (
                <NotLiveBlock
                  source={fieldSource(data.ads, "all")}
                  what="Campaigns and return on ad spend appear here once Meta Ads is connected."
                />
              ) : (
                <CampaignRoas rows={data.ads.byCampaign} onClick={(key) => open("ads", key)} />
              )}
            </Card>
          </>
        )}
        {screen === "bestsellers" && (
          <>
            <ReportCollections />
            <Card title="What is selling, as area" tone="saffron" meta="yesterday · bigger is more">
              <ValueTree
                unit="pieces"
                items={data.bestsellers.rows
                  .filter((r) => r.soldYesterday > 0)
                  .slice(0, 12)
                  .map((r) => {
                    const x = r as { collection?: string | null; category?: string | null };
                    return {
                      id: r.code,
                      label: r.name,
                      value: r.soldYesterday,
                      sub: x.collection || x.category || null,
                    };
                  })}
                onPick={(code) => open("bestsellers", code)}
              />
              <p className="chart-note">Each block is a design; the area is yesterday’s pieces.</p>
            </Card>
            <Card
              title="30 designs to watch"
              tone="saffron"
              meta={`${data.bestsellers.sample ? "SAMPLE · " : ""}${data.bestsellers.window}-day sales · red under ${data.settings.settings.coverRedDays} days`}
            >
              <BestTable rows={data.bestsellers.rows} onRow={(code) => open("bestsellers", code)} />
            </Card>
          </>
        )}
        {screen === "stock" && (
          <>
            <ReportStock />
            <DraftStock />
          </>
        )}
        {screen === "fulfilment" && (
          <>
            <div className="section-metrics">
              <Mini title="Orders" value={data.fulfilment.journey.orders.toLocaleString()} />
              <Mini
                title="At risk"
                value={
                  data.fulfilment.atRisk.count == null ? null : String(data.fulfilment.atRisk.count)
                }
                source={fieldSource(data.fulfilment, "atRisk")}
              />
              <Mini
                title="Return rate"
                value={
                  data.fulfilment.journey.returnRate == null
                    ? null
                    : `${data.fulfilment.journey.returnRate}%`
                }
                source={
                  fieldSource(data.fulfilment, "journey.returned") ??
                  (data.fulfilment.journey.returnRate == null ? POSTEX_NOT_LIVE : undefined)
                }
              />
            </div>
            <div className="fulfil-split">
              <Card title="Order journey" tone="emerald" onClick={() => open("fulfilment")}>
                <Journey data={data.board.journey} onClick={() => open("fulfilment")} />
              </Card>
              <Card title="Top return reasons" tone="emerald" meta="Last 30 days">
                <ReturnReasons source={fieldSource(data.fulfilment, "returnsByCity")} />
              </Card>
            </div>
            <Card
              title="Order funnel"
              tone="emerald"
              meta="how many orders reach each step · tap one"
            >
              <OrderFunnel
                steps={funnelSteps(data.board.journey)}
                onPick={(id) => open("fulfilment", id)}
              />
              <p className="chart-note">Top to bottom: placed, then each step it reached.</p>
            </Card>
          </>
        )}
        {screen === "complaints" && (
          <>
            <div className="section-metrics">
              <Mini
                title="Complaints"
                value={data.complaints.total == null ? null : String(data.complaints.total)}
                source={fieldSource(data.complaints, "all")}
              />
              <Mini
                title="Still open"
                value={data.complaints.open == null ? null : String(data.complaints.open)}
                source={fieldSource(data.complaints, "all")}
              />
              <Mini
                title="Top reason"
                value={data.complaints.byReason[0]?.key ?? null}
                source={fieldSource(data.complaints, "all")}
              />
            </div>
            {fieldSource(data.complaints, "all")?.status === "not_live" ? (
              <Card title="What needs fixing" tone="rose">
                <NotLiveBlock
                  source={fieldSource(data.complaints, "all")}
                  what="Complaints by reason and by design appear here once the complaints sheet is connected."
                />
              </Card>
            ) : (
              <>
                <Card title="What needs fixing" tone="rose">
                  <BarList
                    rows={data.complaints.byReason}
                    onClick={(key) => open("complaints", key)}
                  />
                </Card>
                <Card title="Designs to review" tone="rose">
                  <BarList
                    rows={data.complaints.byDesign.slice(0, 8).map((r) => ({ ...r, key: r.name }))}
                    onClick={(key) => open("complaints", key)}
                  />
                </Card>
              </>
            )}
          </>
        )}
        {screen === "reports" && (
          <Card
            title={`${data.reports.reports.filter((r) => r.ready).length} of ${data.reports.reports.length} ready`}
            tone="rose"
            meta={`${dayMonth(data.reports.day)}${data.reports.sample ? " · SAMPLE DATA" : ""}`}
          >
            <div className="reports-tools">
              <HistoryButton />
            </div>
            <ReportsList />
          </Card>
        )}
        {screen === "settings" && (
          <div className="settings-col">
            <section className="glass-card settings-card" aria-label="Account">
              <Security />
            </section>
            <BasitTargets />
          </div>
        )}
      </div>
    </div>
  );
}
/** shown when the server did not say why the return figures are missing */
const POSTEX_NOT_LIVE: FieldSource = {
  status: "not_live",
  source: "PostEx",
  needs: ["PostEx"],
};
export function Mini({
  title,
  value,
  source,
}: {
  title: string;
  value: string | null;
  source?: FieldSource | undefined;
}) {
  const dead = source?.status === "not_live";
  return (
    <div className="mini-stat">
      <small>{title}</small>
      <div className="editorial">{dead || value == null ? "–" : value}</div>
      {dead ? <NotLivePill source={source} /> : null}
    </div>
  );
}
