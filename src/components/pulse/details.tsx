import { useState, type ReactNode } from "react";
import {
  AlertTriangle,
  Banknote,
  Clock,
  Download,
  Eye,
  MessageSquare,
  Package,
  Palette,
  PackageX,
  Percent,
  Ruler,
  Search,
  ShoppingBag,
  Star,
  Target,
  TrendingUp,
  Truck,
  Undo2,
  Users,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { label, money, lowCover } from "@/data/queries";
import { excel } from "@/lib/pulse/export";
import { type Owner, designHistory } from "@/data/api";
import { FEATURES } from "@/lib/pulse/features";
import { usePulse, useLayers, type Pulse } from "./hooks";
import { BarList } from "./visuals";
import { ReportsList } from "./screens";
import { PanelFrame } from "./panel-frame";
import { DefaultTrend } from "./window-trend";
import { ShareSplit } from "./window-kit";
import {
  AlertCards,
  BubbleCloud,
  COLOR,
  DualBars,
  Gauge,
  GhostBars,
  MiniColumns,
  MutedShape,
  Records,
  StackBar,
  Tile,
  TileRow,
} from "./window-visuals";
import { OrderFunnel, funnelSteps } from "./charts";
import { DotStrip, Sparkline } from "./graphics";
import { ReturnReasons } from "./return-reasons";
import { fieldSource } from "@/lib/pulse/not-live";
import { OwnerDetails } from "./owner-details";
import { ReportDetails } from "./report-ui";
/** Long record lists render 30 at a time: a window with hundreds of rows would stall the zoom. */
/** The order journey steps a window can open; `status` = which order statuses have reached it. */
const FUNNEL_STEP: Record<string, { label: string; status: string[] }> = {
  placed: { label: "Placed", status: [] },
  packed: { label: "Packed", status: ["packed", "dispatched", "delivered", "returned"] },
  dispatched: { label: "Dispatched", status: ["dispatched", "delivered", "returned"] },
  delivered: { label: "Delivered", status: ["delivered"] },
  on_the_way: { label: "On the way", status: ["dispatched"] },
  returned: { label: "Returned", status: ["returned"] },
  not_packed: { label: "Not packed yet", status: ["placed"] },
};

/** One step of the order funnel: how many, what share of all orders, and the orders themselves (folded). */
function FunnelStepBody({
  step,
  journey,
  orders,
  searchBox,
}: {
  step: string;
  journey: Pulse["fulfilment"]["journey"];
  orders: Pulse["orders"]["rows"];
  searchBox: ReactNode;
}) {
  const meta = FUNNEL_STEP[step]!;
  const count =
    step === "placed" ? journey.orders : (journey.steps.find((s) => s.key === step)?.count ?? null);
  const share =
    count != null && journey.orders > 0 ? Math.round((count / journey.orders) * 1000) / 10 : null;
  const rows = meta.status.length ? orders.filter((r) => meta.status.includes(r.status)) : orders;
  return (
    <>
      <TileRow>
        <Tile
          icon={Package}
          label="Orders"
          tone="pink"
          value={count == null ? null : count.toLocaleString("en-PK")}
        />
        <Tile
          icon={Percent}
          label="Of all orders"
          tone="ink"
          value={share == null ? null : `${share}%`}
        />
        <Tile
          icon={Undo2}
          label="Left behind"
          tone="green"
          value={count == null ? null : Math.max(0, journey.orders - count).toLocaleString("en-PK")}
          sub="placed, not here"
        />
      </TileRow>
      {count != null && (
        <>
          <h3 className="panel-h">Share of all orders</h3>
          <StackBar
            format={(v) => v.toLocaleString("en-PK")}
            parts={[
              { label: meta.label, value: count, color: COLOR.pink },
              {
                label: "Other orders",
                value: Math.max(0, journey.orders - count),
                color: "rgba(35,31,32,.12)",
              },
            ]}
          />
        </>
      )}
      <Records title="Latest orders in this step" count={rows.length}>
        {searchBox}
        {rows.length ? (
          <More rows={rows}>
            {(r) => (
              <article className="record-card" key={r.id}>
                <header>
                  <strong>
                    {r.orderNo} · {r.city}
                  </strong>
                  <span>{money(r.net)}</span>
                </header>
                <small>
                  {label(r.channel)} · {label(r.status)} · {r.courier}
                </small>
              </article>
            )}
          </More>
        ) : (
          <p className="empty-message">No orders from this step in the latest list</p>
        )}
      </Records>
    </>
  );
}

function More<T>({ rows, children }: { rows: T[]; children: (row: T, i: number) => ReactNode }) {
  const [n, setN] = useState(30);
  return (
    <>
      {rows.slice(0, n).map(children)}
      {rows.length > n && (
        <Button
          variant="secondary"
          size="sm"
          className="pulse-button more-button"
          onClick={() => setN(n + 30)}
        >
          Show {Math.min(30, rows.length - n)} more · {rows.length - n} left
        </Button>
      )}
    </>
  );
}
function BasitDetails({ owner }: { owner: Owner }) {
  const { data } = usePulse();
  const { search, update, close, open } = useLayers();
  const panel = search.panel;
  const row = search.row;
  const query = (search.q ?? "").toLowerCase();
  const allowed =
    owner.view === "ecommerce"
      ? [
          "sales",
          "orders",
          "aov",
          "conversion",
          "ads",
          "bestsellers",
          "stock",
          "fulfilment",
          "complaints",
          "reports",
        ]
      : ["overview", "fabric", "finished", "process", "outlets"];
  if (panel && !allowed.includes(panel)) return null;
  const tone =
    panel === "ads" || panel === "process"
      ? "indigo"
      : panel === "stock"
        ? "plum"
        : panel === "bestsellers" || panel === "fabric" || panel === "finished"
          ? "saffron"
          : panel === "orders" || panel === "fulfilment"
            ? "emerald"
            : "rose";
  const by = ["channel", "collection", "city", "hour"].includes(search.by ?? "")
    ? (search.by as "channel" | "collection" | "city" | "hour")
    : "channel";
  const sales = data[by];
  const design = data.bestsellers.rows.find((d) => d.code === row);
  const adsSrc = fieldSource(data.ads, "all");
  const riskSrc = fieldSource(data.fulfilment, "atRisk");
  const compSrc = fieldSource(data.complaints, "all");
  const exportData = async (rows: unknown[], name: string) => {
    try {
      await excel(rows, name);
      toast.success(data.board.sample ? "Sample records downloaded" : "Records downloaded");
    } catch {
      toast.error("Could not download records");
    }
  };
  const searchBox = (
    <label className="search-box">
      <Search size={14} />
      <input
        aria-label="Search records"
        placeholder="Search records…"
        value={search.q ?? ""}
        onChange={(e) => update({ ...search, q: e.target.value })}
      />
    </label>
  );
  const download = (
    rows: unknown[],
    name: string,
    opts: { label?: string; note?: string; min?: number } = {},
  ) =>
    rows.length < (opts.min ?? 5) ? null : (
      <div className="panel-action">
        <span className="muted text-[12px]">
          {opts.note ?? `${rows.length} ${data.board.sample ? "sample " : ""}records`}
        </span>
        <Button
          variant="outline"
          size="sm"
          className="pulse-button"
          onClick={() => void exportData(rows, name)}
        >
          <Download />
          {opts.label ?? "Download Excel"}
        </Button>
      </div>
    );
  const matches = (value: unknown) => JSON.stringify(value).toLowerCase().includes(query);
  const back = () => {
    const { row: _row, q: _q, ...rest } = search;
    update(rest);
  };
  let title = label(panel ?? "");
  if (panel === "sales")
    title = row
      ? `${label(row)} sales`
      : `${money(sales.net)} of ${(sales.target / 100000).toFixed(0)} lakh`;
  if (panel === "bestsellers") title = design?.name ?? "30 designs to watch";
  if (panel === "aov") title = money(data.board.tiles.netSales.aov);
  if (panel === "conversion")
    title =
      data.board.tiles.conversion.value == null
        ? "Conversion"
        : `${data.board.tiles.conversion.value}% conversion`;
  if (panel === "ads")
    title = data.ads.costPct == null ? "Ads & marketing" : `${data.ads.costPct}% ad cost`;
  const stepRow = panel === "fulfilment" && row != null && FUNNEL_STEP[row] != null;
  if (stepRow) title = `${FUNNEL_STEP[row!]!.label} orders`;
  else if (panel === "fulfilment")
    title =
      data.fulfilment.atRisk.count == null
        ? "Orders & delivery"
        : `${data.fulfilment.atRisk.count} orders at risk`;
  if (panel === "stock")
    title = row
      ? label(row)
      : `${(data.stock.totals.warehouse ?? data.stock.totals.web).toLocaleString()} pieces ${data.stock.totals.warehouse == null ? "on the website" : "on hand"}`;
  if (panel === "orders") title = `${data.board.tiles.orders.value} orders yesterday`;
  if (panel === "reports")
    title = `${data.reports.reports.filter((r) => r.ready).length} of ${data.reports.reports.length} reports ready`;
  if (panel === "complaints")
    title = data.complaints.total == null ? "Customer care" : `${data.complaints.total} complaints`;
  if (panel === "alerts") title = "Needs attention";
  const salesRow = sales.rows.find((r) => String(r.key) === row);
  const orderRows = data.orders.rows.filter(
    (r) =>
      (panel === "sales"
        ? (by === "channel" && r.channel === row) ||
          (by === "city" && r.city === row) ||
          (by === "collection" && r.items.some((i) => i.name.includes(row ?? ""))) ||
          (by === "hour" && new Date(r.placedAt).getUTCHours() === Number(row))
        : true) && matches(r),
  );
  const complaintDesign = data.complaints.byDesign.find((d) => d.name === row)?.key;
  const complaintRows = data.complaints.latest.filter(
    (r) =>
      (!row || r.reason === row || r.design === row || r.design === complaintDesign) && matches(r),
  );
  const riskRows = data.fulfilment.atRisk.rows.filter(
    (r) => (!row || r.city === row || r.channel === row) && matches(r),
  );
  const lakh = (n: number) => `${(n / 100000).toFixed(1)} L`;
  const { coverRedDays: redD, coverAmberDays: amberD } = data.settings.settings;
  const coverTone = (c: number) => (c < redD ? "red" : c < amberD ? "amber" : "green");
  const bestRows = data.bestsellers.rows.filter(matches);
  const covered = data.bestsellers.rows.reduce(
    (a, r) => {
      a[coverTone(r.cover)] += 1;
      return a;
    },
    { red: 0, amber: 0, green: 0 },
  );
  const reasonIcon = (reason: string) =>
    /size|fit|stitch/i.test(reason)
      ? Ruler
      : /colou?r|shade/i.test(reason)
        ? Palette
        : /late|delay|slow/i.test(reason)
          ? Clock
          : /wrong|missing|item/i.test(reason)
            ? PackageX
            : /refund|money|payment/i.test(reason)
              ? Banknote
              : MessageSquare;
  const orderRecords = (
    <Records title="Order records" count={orderRows.length}>
      {searchBox}
      {orderRows.length ? (
        <More rows={orderRows}>
          {(r) => (
            <article className="record-card" key={r.id}>
              <header>
                <strong>
                  {r.orderNo} · {r.city}
                </strong>
                <span>{money(r.net)}</span>
              </header>
              <small>
                {label(r.channel)} · {label(r.status)} · {r.courier}
              </small>
              {r.items.map((i, index) => (
                <p key={index}>
                  {i.qty} × {i.name} · {i.size}
                  <span className="design-code"> {i.design}</span>
                </p>
              ))}
            </article>
          )}
        </More>
      ) : (
        <p className="empty-message">
          {query ? "No matching orders" : "Order records for this selection are not connected"}
        </p>
      )}
      {download(orderRows, `${row ?? "all"}-orders`)}
    </Records>
  );
  return (
    <PanelFrame
      panel={panel}
      row={row}
      title={title}
      tone={tone}
      root={owner.view === "ecommerce" ? "Today" : "Overview"}
      onBack={back}
    >
      <DefaultTrend panel={panel} row={row} />
      {panel === "sales" && !row && (
        <>
          <TileRow>
            <Tile icon={ShoppingBag} label="Gross" tone="pink" value={lakh(sales.gross)} />
            <Tile
              icon={Percent}
              label="Discounts"
              tone="ink"
              value={sales.discount == null ? null : lakh(sales.discount)}
              source={fieldSource(sales, "discount")}
            />
            <Tile
              icon={Undo2}
              label="Returns"
              tone="green"
              value={sales.returns == null ? null : lakh(sales.returns)}
              source={fieldSource(sales, "returns")}
            />
          </TileRow>
          <div className="slice-tabs">
            {(["channel", "collection", "hour", "city"] as const)
              .filter((tab) =>
                tab === "hour"
                  ? FEATURES.salesByHour
                  : tab === "city"
                    ? FEATURES.salesByCity
                    : true,
              )
              .map((tab) => (
                <Button
                  key={tab}
                  variant="secondary"
                  size="sm"
                  className={`pulse-button ${by === tab ? "active" : ""}`}
                  onClick={() => update({ panel, by: tab })}
                >
                  By {tab}
                </Button>
              ))}
          </div>
          {by === "hour" ? (
            <MiniColumns
              rows={sales.rows.map((r) => ({
                key: String(r.key),
                label: `${r.key}h`,
                value: r.net,
              }))}
              format={lakh}
              onPick={(key) => update({ ...search, row: key })}
            />
          ) : by === "city" ? (
            <BubbleCloud
              rows={sales.rows.map((r) => ({ key: label(String(r.key)), value: r.net }))}
              format={lakh}
              onPick={(name) => {
                const hit = sales.rows.find((r) => label(String(r.key)) === name);
                if (hit) update({ ...search, row: String(hit.key) });
              }}
            />
          ) : null}
          {by === "channel" || by === "collection" ? (
            <ShareSplit
              rows={sales.rows}
              valueKey="net"
              format={lakh}
              centerLabel="net"
              onPick={(key) => update({ ...search, row: key })}
            />
          ) : (
            <ShareSplit
              rows={sales.rows}
              valueKey="net"
              format={lakh}
              centerLabel="net"
              max={4}
              size={96}
              onPick={(key) => update({ ...search, row: key })}
            />
          )}
          <Records title={`By ${by} · table`} count={sales.rows.length}>
            <div className="table-wrap">
              <table className="pulse-table">
                <thead>
                  <tr>
                    <th>{by}</th>
                    <th>Orders / units</th>
                    <th>Net sales</th>
                    <th>Share</th>
                  </tr>
                </thead>
                <tbody>
                  {sales.rows.map((r) => (
                    <tr
                      key={r.key}
                      data-zoom=""
                      onClick={() => update({ ...search, row: String(r.key) })}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") update({ ...search, row: String(r.key) });
                      }}
                    >
                      <td>{label(r.key)}</td>
                      <td>{"orders" in r ? r.orders : "units" in r ? r.units : "not connected"}</td>
                      <td>{money(r.net)}</td>
                      <td>{r.share}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {download(sales.rows, `sales-by-${by}`)}
          </Records>
        </>
      )}
      {panel === "sales" && row && (
        <>
          {salesRow && (
            <TileRow>
              <Tile icon={ShoppingBag} label="Net sales" tone="pink" value={money(salesRow.net)} />
              <Tile
                icon={Package}
                label={"orders" in salesRow ? "Orders" : "Units"}
                tone="ink"
                value={String(
                  "orders" in salesRow
                    ? salesRow.orders
                    : "units" in salesRow
                      ? salesRow.units
                      : "not connected",
                )}
              />
              <Tile icon={Percent} label="Share" tone="green" value={`${salesRow.share}%`} />
            </TileRow>
          )}
          {salesRow && (
            <StackBar
              format={(n) => `${n}%`}
              parts={[
                { label: label(row), value: salesRow.share, color: COLOR.pink },
                {
                  label: "The rest",
                  value: Math.max(0, 100 - salesRow.share),
                  color: "rgba(35,31,32,.16)",
                },
              ]}
            />
          )}
          {orderRecords}
        </>
      )}
      {panel === "orders" && (
        <>
          <TileRow>
            <Tile
              icon={Package}
              label="Orders"
              tone="pink"
              value={String(data.board.tiles.orders.value)}
              delta={data.board.tiles.orders.vsLastWeek}
              sub="vs last week"
            />
            <Tile
              icon={ShoppingBag}
              label="Net sales"
              tone="ink"
              value={money(data.board.tiles.netSales.value)}
            />
            <Tile
              icon={Undo2}
              label="Cancelled"
              tone="green"
              value={String(data.channel.cancelled)}
            />
          </TileRow>
          <h3 className="panel-h">Orders by hour</h3>
          <MiniColumns
            rows={data.hour.rows.map((r) => ({
              key: String(r.key),
              label: `${r.key}h`,
              value: "orders" in r ? r.orders : 0,
            }))}
            format={(n) => `${n} orders`}
            onPick={(key) => open("sales", key)}
          />
          <h3 className="panel-h">Orders by channel</h3>
          <ShareSplit
            rows={data.channel.rows}
            valueKey="orders"
            format={(n) => String(n)}
            centerLabel="orders"
            onPick={(key) => open("sales", key)}
          />
          {orderRecords}
        </>
      )}
      {panel === "bestsellers" && !row && (
        <>
          <TileRow>
            <Tile
              icon={Star}
              label="Live designs"
              tone="pink"
              value={String(data.bestsellers.liveDesigns)}
            />
            <Tile
              icon={Percent}
              label="Sales share"
              tone="ink"
              value={`${data.bestsellers.topShare}%`}
            />
            <Tile
              icon={AlertTriangle}
              label="Low cover"
              tone="green"
              value={String(lowCover(data.bestsellers.rows, redD))}
            />
          </TileRow>
          <div className="gauge-row">
            <Gauge
              value={Math.min(
                30,
                data.bestsellers.rows.reduce((s, r) => s + r.cover, 0) /
                  Math.max(1, data.bestsellers.rows.length),
              )}
              max={30}
              bands={[
                { to: redD, color: "var(--bad-ink)" },
                { to: amberD, color: COLOR.amber },
                { to: 30, color: COLOR.green },
              ]}
              center={`${Math.round(data.bestsellers.rows.reduce((s, r) => s + r.cover, 0) / Math.max(1, data.bestsellers.rows.length))}d`}
              sub="avg cover"
            />
            <DotStrip
              groups={[
                { n: covered.red, color: "var(--bad-ink)", label: "red" },
                { n: covered.amber, color: COLOR.amber, label: "amber" },
                { n: covered.green, color: COLOR.green, label: "green" },
              ]}
            />
          </div>
          <h3 className="panel-h">Top designs</h3>
          {searchBox}
          <More rows={bestRows}>
            {(r, i) => {
              const top = Math.max(
                ...data.bestsellers.rows.map((x) => x.soldWindow || x.soldYesterday),
                1,
              );
              const state = coverTone(r.cover);
              return (
                <button
                  type="button"
                  key={r.code}
                  className="rank-row"
                  data-zoom=""
                  onClick={() => update({ ...search, row: r.code, q: "" })}
                >
                  <span className={`medal ${i < 3 ? `m${i + 1}` : ""}`}>{i + 1}</span>
                  <span className="rank-name">
                    <strong>{r.name}</strong>
                    <span className="bar-list-track">
                      <span
                        style={{ width: `${((r.soldWindow || r.soldYesterday) / top) * 100}%` }}
                      />
                    </span>
                  </span>
                  <span className="rank-cover">
                    <b className={state}>{r.cover} d</b>
                    <small>{r.soldYesterday} sold</small>
                  </span>
                </button>
              );
            }}
          </More>
          {download(bestRows, "bestsellers")}
        </>
      )}
      {panel === "bestsellers" && row && design && (
        <>
          <p className="panel-subtitle">
            {design.code} · {design.collection} · {design.category}
          </p>
          <div className="win-hero">
            <Gauge
              value={Math.min(30, design.cover)}
              max={30}
              bands={[
                { to: redD, color: "var(--bad-ink)" },
                { to: amberD, color: COLOR.amber },
                { to: 30, color: COLOR.green },
              ]}
              center={`${design.cover}d`}
              sub="left"
            />
            <TileRow>
              <Tile icon={Package} label="On hand" tone="pink" value={String(design.onHand)} />
              <Tile
                icon={TrendingUp}
                label="Sold yesterday"
                tone="ink"
                value={String(design.soldYesterday)}
              />
              <Tile icon={Wallet} label="Price" tone="green" value={money(design.price, true)} />
            </TileRow>
          </div>
          {design.sizes.length > 0 && (
            <>
              <h3 className="panel-h">Sizes</h3>
              <div className="size-dots">
                {design.sizes.map((s) => (
                  <span
                    key={s.size}
                    className={s.low ? "low" : ""}
                    title={`${s.onHand} pieces · ${s.cover} days`}
                  >
                    <i />
                    {s.size}
                    <b>{s.onHand}</b>
                  </span>
                ))}
              </div>
            </>
          )}
          <h3 className="panel-h">Last 30 days</h3>
          {row === "SLX-2231" && data.design ? (
            <>
              <Sparkline
                points={data.design.daily.map((d) => ({ day: d.day, value: d.units }))}
                color="var(--primary)"
                height={64}
                format={(v) => `${Math.round(v)} units`}
                inner
              />
              <TileRow>
                <Tile
                  icon={Package}
                  label="Units sold"
                  tone="pink"
                  value={String(data.design.units30)}
                />
                <Tile
                  icon={ShoppingBag}
                  label="Net sales"
                  tone="ink"
                  value={money(data.design.net30)}
                />
                <Tile
                  icon={Eye}
                  label="Ad spend"
                  tone="green"
                  value={money(data.design.ads.spend30)}
                />
              </TileRow>
              <BarList rows={data.design.byChannel} valueKey="units" />
            </>
          ) : (
            <MutedShape
              source={undefined}
              what="30-day history per design appears once the server sends it."
            >
              <GhostBars n={30} />
            </MutedShape>
          )}
          <div className="setting-row">
            <span>Ads running</span>
            <strong>{design.adsOn == null ? "–" : design.adsOn ? "Yes" : "No"}</strong>
          </div>
          {data.board.sample &&
            download(
              row === "SLX-2231" && data.design ? data.design.daily : designHistory(design),
              `${row}-30-days`,
              {
                label: "Download 30-day history",
                note: `${data.board.sample ? "SAMPLE · " : ""}one row per day`,
                min: 1,
              },
            )}
        </>
      )}
      {panel === "ads" && (
        <>
          <TileRow>
            <Tile
              icon={Wallet}
              label="Net spend"
              tone="pink"
              value={adsSrc?.status === "not_live" ? null : money(data.ads.spend)}
              source={adsSrc}
            />
            <Tile
              icon={Wallet}
              label="Gross spend"
              tone="ink"
              value={adsSrc?.status === "not_live" ? null : money(data.ads.grossSpend)}
              source={adsSrc}
            />
            <Tile
              icon={Target}
              label="Target"
              tone="green"
              value={`${data.ads.target}%`}
              sub="of sales"
            />
          </TileRow>
          {adsSrc?.status === "not_live" ? (
            <>
              <MutedShape
                source={adsSrc}
                what="Spend, sales and return on ad spend appear here once Meta Ads is connected."
              >
                <div className="gauge-row">
                  <Gauge
                    value={null}
                    max={6}
                    bands={[
                      { to: 1, color: "#999" },
                      { to: 2, color: "#bbb" },
                      { to: 6, color: "#ddd" },
                    ]}
                    center="–"
                    sub="ad return"
                  />
                </div>
                <GhostBars n={14} />
              </MutedShape>
            </>
          ) : (
            <>
              <div className="gauge-row">
                <Gauge
                  value={data.ads.blendedRoas}
                  max={6}
                  bands={[
                    { to: 1, color: "var(--bad-ink)" },
                    { to: 2, color: COLOR.amber },
                    { to: 6, color: COLOR.green },
                  ]}
                  center={data.ads.blendedRoas == null ? "–" : `${data.ads.blendedRoas}×`}
                  sub="ad return"
                />
                <ShareSplit
                  rows={data.ads.byPlatform}
                  valueKey="spend"
                  format={lakh}
                  centerLabel="spend"
                  size={96}
                  onPick={(key) => update({ ...search, by: "platform", row: key })}
                />
              </div>
              <h3 className="panel-h">Spend and sales a day</h3>
              <DualBars
                rows={data.ads.perDay.map((d) => ({
                  key: d.day,
                  a: d.spend,
                  b: d.net,
                  title: `${d.day}: spend ${money(d.spend)} · sales ${money(d.net)}`,
                }))}
              />
              <h3 className="panel-h">Campaigns</h3>
              <BarList
                rows={data.ads.byCampaign.filter((r) => !row || r.key === row)}
                valueKey="spend"
                format={lakh}
                onClick={(key) => update({ ...search, row: key })}
              />
              <TileRow>
                <Tile
                  icon={Clock}
                  label="Days over target"
                  tone="ink"
                  value={`${data.ads.daysOverTarget} of ${data.ads.days}`}
                />
                <Tile
                  icon={Percent}
                  label="Own-channel cost"
                  tone="green"
                  value={`${data.ads.ownChannelCostPct}%`}
                />
              </TileRow>
            </>
          )}
          {download(
            search.by === "platform"
              ? data.ads.byPlatform
              : search.by === "day"
                ? data.ads.perDay
                : data.ads.byCampaign,
            "ads",
          )}
        </>
      )}
      {panel === "stock" && (
        <>
          <TileRow>
            <Tile
              icon={Package}
              label="Warehouse"
              tone="pink"
              value={
                data.stock.totals.warehouse == null
                  ? null
                  : data.stock.totals.warehouse.toLocaleString()
              }
              source={fieldSource(data.stock, "totals.warehouse")}
            />
            <Tile
              icon={ShoppingBag}
              label="Website"
              tone="ink"
              value={data.stock.totals.web.toLocaleString()}
            />
            <Tile
              icon={Star}
              label="Live designs"
              tone="green"
              value={String(data.stock.liveDesigns)}
            />
          </TileRow>
          <ShareSplit
            rows={data.stock.rows.filter((r) => !row || r.category === row)}
            valueKey={data.stock.rows.some((r) => (r.warehouse ?? 0) > 0) ? "warehouse" : "web"}
            format={(n) => n.toLocaleString()}
            centerLabel="pieces"
            onPick={(key) => update({ ...search, row: key })}
          />
          <h3 className="panel-h">Live on the website</h3>
          <div className="cat-bars">
            {data.stock.rows
              .filter((r) => !row || r.category === row)
              .map((r) => (
                <button
                  type="button"
                  key={r.category}
                  className="cat-row"
                  data-zoom=""
                  onClick={() => update({ ...search, row: r.category })}
                >
                  <span>{r.category}</span>
                  <StackBar
                    compact
                    format={(n) => n.toLocaleString()}
                    parts={[
                      { label: "Live", value: r.web, color: COLOR.green },
                      { label: "Not live", value: r.notOnWeb ?? 0, color: "rgba(35,31,32,.22)" },
                    ]}
                  />
                  <b>{r.liveShare == null ? "" : `${r.liveShare}%`}</b>
                </button>
              ))}
          </div>
          {data.stock.draft && (
            <>
              <h3 className="panel-h">Draft, not for sale</h3>
              <div className="gauge-row">
                <Tile
                  icon={Package}
                  label="Draft pieces"
                  tone="ink"
                  value={data.stock.draft.pieces.toLocaleString()}
                  sub={`${data.stock.draft.designs} designs`}
                />
                <DotStrip
                  groups={[
                    {
                      n: Math.max(1, Math.round(data.stock.draft.pieces / 500)),
                      color: "rgba(35,31,32,.55)",
                      label: "×500 pieces",
                    },
                  ]}
                />
              </div>
            </>
          )}
          <h3 className="panel-h">Running out first</h3>
          <div className="icon-rows">
            {[...data.bestsellers.rows]
              .sort((a, b) => a.cover - b.cover)
              .slice(0, 5)
              .map((r) => (
                <button
                  type="button"
                  key={r.code}
                  className="icon-row"
                  data-zoom=""
                  onClick={() => open("bestsellers", r.code)}
                >
                  <Package size={18} aria-hidden="true" />
                  <span>{r.name}</span>
                  <b className={coverTone(r.cover) === "red" ? "bad" : ""}>{r.cover} d</b>
                </button>
              ))}
          </div>
          {download(
            data.stock.rows.filter((r) => !row || r.category === row),
            "stock",
          )}
        </>
      )}
      {panel === "fulfilment" && stepRow && (
        <FunnelStepBody
          step={row!}
          journey={data.fulfilment.journey}
          orders={data.orders.rows}
          searchBox={searchBox}
        />
      )}
      {panel === "fulfilment" && !stepRow && (
        <>
          <TileRow>
            <Tile
              icon={Truck}
              label="At risk"
              tone="pink"
              value={
                data.fulfilment.atRisk.count == null ? null : String(data.fulfilment.atRisk.count)
              }
              source={riskSrc}
            />
            <Tile
              icon={Package}
              label="Not dispatched"
              tone="ink"
              value={
                data.fulfilment.atRisk.notDispatched == null
                  ? null
                  : String(data.fulfilment.atRisk.notDispatched)
              }
              source={riskSrc}
            />
            <Tile
              icon={Clock}
              label="Late on road"
              tone="green"
              value={
                data.fulfilment.atRisk.lateOnRoad == null
                  ? null
                  : String(data.fulfilment.atRisk.lateOnRoad)
              }
              source={riskSrc}
            />
          </TileRow>
          <h3 className="panel-h">Order journey</h3>
          <div className="win-chart">
            <OrderFunnel
              inner
              steps={funnelSteps(data.fulfilment.journey)}
              onPick={(id) => open("fulfilment", id)}
            />
          </div>
          {data.fulfilment.journey.steps.some((s) => s.key === "returned" && s.count != null) && (
            <TileRow>
              {data.fulfilment.journey.steps
                .filter(
                  (s) =>
                    ["returned", "on_the_way", "not_packed"].includes(s.key) && s.count != null,
                )
                .map((s) => (
                  <Tile
                    key={s.key}
                    icon={s.key === "returned" ? Undo2 : s.key === "on_the_way" ? Truck : Package}
                    label={s.label}
                    tone={s.key === "returned" ? "pink" : "ink"}
                    value={String(s.count)}
                    sub={`${s.pct}%`}
                  />
                ))}
            </TileRow>
          )}
          <h3 className="panel-h">Why orders come back</h3>
          <ReturnReasons source={riskSrc} />
          <Records title="At-risk orders" count={riskRows.length}>
            {searchBox}
            <More rows={riskRows}>
              {(r) => (
                <article className="record-card" key={r.id}>
                  <header>
                    <strong>
                      {r.orderNo} · {r.city}
                    </strong>
                    <span>{r.ageDays} days</span>
                  </header>
                  <small>
                    {r.courier} · {label(r.reason)}
                  </small>
                  <p>
                    {money(r.net)} · {label(r.status)}
                  </p>
                </article>
              )}
            </More>
            {!riskRows.length && (
              <p className="empty-message">
                {riskSrc?.status === "not_live"
                  ? "At-risk orders appear here once PostEx is connected"
                  : "No matching at-risk orders"}
              </p>
            )}
            {download(riskRows, "at-risk-orders")}
          </Records>
        </>
      )}
      {panel === "complaints" && (
        <>
          <TileRow>
            <Tile
              icon={MessageSquare}
              label="Total"
              tone="pink"
              value={data.complaints.total == null ? null : String(data.complaints.total)}
              source={compSrc}
            />
            <Tile
              icon={Clock}
              label="Open"
              tone="ink"
              value={data.complaints.open == null ? null : String(data.complaints.open)}
              source={compSrc}
            />
            <Tile
              icon={TrendingUp}
              label="Last 7 days"
              tone="green"
              value={
                data.board.complaints7.total == null ? null : String(data.board.complaints7.total)
              }
              source={compSrc}
            />
          </TileRow>
          {!row &&
            (compSrc?.status === "not_live" ? (
              <MutedShape
                source={compSrc}
                what="Reasons and designs appear once the complaints sheet is connected."
              >
                <GhostBars n={8} />
              </MutedShape>
            ) : (
              <>
                <div className="reason-grid">
                  {data.complaints.byReason.slice(0, 6).map((r) => {
                    const Icon = reasonIcon(r.key);
                    return (
                      <button
                        type="button"
                        key={r.key}
                        data-zoom=""
                        onClick={() => update({ ...search, row: r.key })}
                      >
                        <Icon size={18} aria-hidden="true" />
                        <b>{r.count}</b>
                        <small>{r.key}</small>
                      </button>
                    );
                  })}
                </div>
                <h3 className="panel-h">By design</h3>
                <BarList
                  rows={data.complaints.byDesign
                    .slice(0, 5)
                    .map((d) => ({ key: d.name, count: d.count }))}
                  onClick={(key) => update({ ...search, row: key })}
                />
              </>
            ))}
          <Records title={row ?? "Latest complaints"} count={complaintRows.length}>
            {searchBox}
            <More rows={complaintRows}>
              {(r) => (
                <article className="record-card" key={r.id}>
                  <header>
                    <strong>{r.reason}</strong>
                    <span>{r.status}</span>
                  </header>
                  <small>
                    {r.design} · {label(r.channel)} · {r.day}
                  </small>
                  <p>Order {r.orderId?.replace("sample:", "#") ?? "–"}</p>
                </article>
              )}
            </More>
            {!complaintRows.length && (
              <p className="empty-message">
                {compSrc?.status === "not_live"
                  ? "Complaints appear here once the complaints sheet is connected"
                  : "No matching complaints"}
              </p>
            )}
            {download(complaintRows, "complaints")}
          </Records>
        </>
      )}
      {panel === "aov" && (
        <>
          <TileRow>
            <Tile
              icon={Package}
              label="Orders"
              tone="pink"
              value={String(data.board.tiles.orders.value)}
            />
            <Tile
              icon={ShoppingBag}
              label="Net sales"
              tone="ink"
              value={money(data.board.tiles.netSales.value)}
            />
            <Tile
              icon={Undo2}
              label="Cancelled"
              tone="green"
              value={String(data.channel.cancelled)}
            />
          </TileRow>
          <h3 className="panel-h">Average order by channel</h3>
          <BarList
            rows={data.channel.rows}
            valueKey="aov"
            format={(n) => money(n)}
            onClick={(key) => open("sales", key)}
          />
        </>
      )}
      {panel === "conversion" && (
        <>
          <TileRow>
            <Tile
              icon={Users}
              label="Visitors"
              tone="pink"
              value={
                data.board.tiles.conversion.sessions == null
                  ? null
                  : String(data.board.tiles.conversion.sessions)
              }
            />
            <Tile
              icon={Package}
              label="Website orders"
              tone="ink"
              value={
                data.board.tiles.conversion.websiteOrders == null
                  ? null
                  : String(data.board.tiles.conversion.websiteOrders)
              }
            />
            <Tile
              icon={Percent}
              label="Conversion"
              tone="green"
              value={
                data.board.tiles.conversion.value == null
                  ? null
                  : `${data.board.tiles.conversion.value}%`
              }
            />
          </TileRow>
          <h3 className="panel-h">Visitors to orders</h3>
          {data.board.tiles.conversion.sessions != null &&
          data.board.tiles.conversion.websiteOrders != null ? (
            <div className="win-chart small">
              <OrderFunnel
                unit=""
                steps={[
                  {
                    id: "visitors",
                    label: "Visitors",
                    value: data.board.tiles.conversion.sessions,
                  },
                  {
                    id: "orders",
                    label: "Orders",
                    value: Math.max(1, data.board.tiles.conversion.websiteOrders),
                  },
                ]}
              />
            </div>
          ) : (
            <MutedShape source={undefined} what="Visitors appear once Shopify sessions are read.">
              <GhostBars n={6} />
            </MutedShape>
          )}
          <div className="setting-row">
            <span>Website net sales</span>
            <strong>
              {money(data.channel.rows.find((r) => r.key === "website")?.net ?? null)}
            </strong>
          </div>
        </>
      )}
      {panel === "reports" && (
        <>
          <DotStrip
            groups={[
              {
                n: data.reports.reports.filter((r) => r.ready).length,
                color: COLOR.green,
                label: "ready",
              },
              {
                n: data.reports.reports.filter((r) => !r.ready).length,
                color: "rgba(35,31,32,.25)",
                label: "not ready",
              },
            ]}
          />
          <ReportsList />
        </>
      )}
      {panel === "alerts" && (
        <AlertCards
          alerts={data.alerts.alerts.map((a) => ({
            id: a.id,
            severity: a.severity,
            title: a.title,
            body: a.body,
            card: a.card,
          }))}
          onOpen={(card) => open(card)}
        />
      )}
    </PanelFrame>
  );
}

/** Basit's and Ahmed's panels never share data: each owner gets only their own. */
export function Details({ owner }: { owner: Owner }) {
  return owner.view === "business" ? (
    <OwnerDetails />
  ) : (
    <>
      <ReportDetails />
      <BasitDetails owner={owner} />
    </>
  );
}
