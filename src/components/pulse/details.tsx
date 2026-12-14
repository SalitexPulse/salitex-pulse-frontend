import { Download, Search, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { label, money, lowCover } from "@/data/queries";
import { excel } from "@/lib/pulse/export";
import { type Owner, designHistory } from "@/data/api";
import { FEATURES } from "@/lib/pulse/features";
import { usePulse, useLayers } from "./hooks";
import { BestTable, BarList } from "./visuals";
import { Mini, ReportsList } from "./screens";
import { PanelFrame } from "./panel-frame";
import { DefaultTrend } from "./window-trend";
import { NotLiveBlock } from "./not-live";
import { fieldSource } from "@/lib/pulse/not-live";
import { OwnerDetails } from "./owner-details";
import { ReportDetails } from "./report-ui";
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
  if (panel === "fulfilment")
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
          <div className="panel-kpis">
            <Mini title="Gross" value={`${(sales.gross / 100000).toFixed(1)} L`} />
            <Mini
              title="Discounts"
              value={sales.discount == null ? null : `${(sales.discount / 100000).toFixed(1)} L`}
              source={fieldSource(sales, "discount")}
            />
            <Mini
              title="Returns"
              value={sales.returns == null ? null : `${(sales.returns / 100000).toFixed(1)} L`}
              source={fieldSource(sales, "returns")}
            />
          </div>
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
          <div className="panel-chart">
            <BarList
              rows={sales.rows.slice(0, 6)}
              valueKey="net"
              format={(n) => `${(n / 100000).toFixed(1)} L`}
              onClick={(key) => update({ ...search, row: key })}
            />
          </div>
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
                    onClick={() => update({ ...search, row: String(r.key) })}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") update({ ...search, row: String(r.key) });
                    }}
                  >
                    <td>{label(r.key)}</td>
                    <td>{"orders" in r ? r.orders : "units" in r ? r.units : "not connected"}</td>
                    <td>{money(r.net)}</td>
                    <td>
                      {r.share}% <ArrowUpRight className="inline" size={10} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {download(sales.rows, `sales-by-${by}`)}
        </>
      )}
      {((panel === "sales" && row) || panel === "orders") && (
        <>
          {salesRow && panel === "sales" && (
            <div className="panel-kpis">
              <Mini title="Net sales" value={money(salesRow.net)} />
              <Mini
                title="Orders / units"
                value={String(
                  "orders" in salesRow
                    ? salesRow.orders
                    : "units" in salesRow
                      ? salesRow.units
                      : "not connected",
                )}
              />
              <Mini title="Share" value={`${salesRow.share}%`} />
            </div>
          )}
          <h3>{panel === "sales" && row ? `${label(row)} orders` : "Order records"}</h3>
          {searchBox}
          {orderRows.length ? (
            orderRows.map((r) => (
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
            ))
          ) : (
            <p className="empty-message">
              {query ? "No matching orders" : "Order records for this selection are not connected"}
            </p>
          )}
          {download(orderRows, `${row ?? "all"}-orders`)}
        </>
      )}
      {panel === "bestsellers" && !row && (
        <>
          <div className="panel-kpis">
            <Mini title="Live designs" value={String(data.bestsellers.liveDesigns)} />
            <Mini title="Sales share" value={`${data.bestsellers.topShare}%`} />
            <Mini
              title="Low cover"
              value={String(lowCover(data.bestsellers.rows, data.settings.settings.coverRedDays))}
            />
          </div>
          {searchBox}
          <BestTable
            rows={data.bestsellers.rows.filter(matches)}
            onRow={(code) => update({ ...search, row: code, q: "" })}
          />
          {download(data.bestsellers.rows.filter(matches), "bestsellers")}
        </>
      )}
      {panel === "bestsellers" && row && design && (
        <>
          <p className="panel-subtitle">
            {design.code} · {design.collection} · {design.category}
          </p>
          <div className="panel-kpis">
            <Mini title="On hand" value={String(design.onHand)} />
            <Mini title="Days of cover" value={String(design.cover)} />
            <Mini title="Sold yesterday" value={String(design.soldYesterday)} />
          </div>
          {design.sizes.length > 0 && (
            <>
              <h3>Size availability</h3>
              {design.sizes.map((s) => (
                <div className="setting-row" key={s.size}>
                  <span>{s.size}</span>
                  <strong>
                    {s.onHand} pieces · <span className={s.low ? "bad" : ""}>{s.cover} days</span>
                  </strong>
                </div>
              ))}
            </>
          )}
          <div className="setting-row">
            <span>Price</span>
            <strong>{money(design.price, true)}</strong>
          </div>
          <div className="setting-row">
            <span>Ads running</span>
            <strong>{design.adsOn ? "Yes" : "No"}</strong>
          </div>
          {row === "SLX-2231" && data.design && (
            <>
              <h3 className="mt-6">Last 30 days</h3>
              <div className="panel-kpis mt-3">
                <Mini title="Units sold" value={String(data.design.units30)} />
                <Mini title="Net sales" value={money(data.design.net30)} />
                <Mini title="Ad spend" value={money(data.design.ads.spend30)} />
              </div>
              <BarList rows={data.design.byChannel} valueKey="units" />
            </>
          )}
          {!data.board.sample && (
            <p className="spark-empty">
              30-day history per design appears once the server sends it.
            </p>
          )}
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
          <div className="panel-kpis">
            <Mini
              title="Blended ROAS"
              value={data.ads.blendedRoas == null ? null : `${data.ads.blendedRoas}×`}
              source={adsSrc}
            />
            <Mini title="Net spend" value={money(data.ads.spend)} source={adsSrc} />
            <Mini title="Gross spend" value={money(data.ads.grossSpend)} source={adsSrc} />
          </div>
          <div className="slice-tabs">
            {["campaign", "platform", "day"].map((tab) => (
              <Button
                key={tab}
                variant="secondary"
                size="sm"
                className={`pulse-button ${(search.by ?? "campaign") === tab ? "active" : ""}`}
                onClick={() => update({ panel, by: tab })}
              >
                By {tab}
              </Button>
            ))}
          </div>
          <BarList
            rows={(search.by === "platform"
              ? data.ads.byPlatform
              : search.by === "day"
                ? data.ads.perDay.map((d) => ({ ...d, key: d.day }))
                : data.ads.byCampaign
            ).filter((r) => !row || ("key" in r && r.key === row))}
            valueKey="spend"
            format={(n) => `${(n / 100000).toFixed(1)} L`}
            onClick={(key) => update({ ...search, row: key })}
          />
          <div className="setting-row">
            <span>Target</span>
            <strong>{data.ads.target}% of sales</strong>
          </div>
          {adsSrc?.status === "not_live" ? (
            <NotLiveBlock
              source={adsSrc}
              what="Spend, campaigns and return on ad spend appear here once Meta Ads is connected."
            />
          ) : (
            <>
              <div className="setting-row">
                <span>Days above target</span>
                <strong>
                  {data.ads.daysOverTarget} of {data.ads.days}
                </strong>
              </div>
              <div className="setting-row">
                <span>Own-channel cost</span>
                <strong>{data.ads.ownChannelCostPct}%</strong>
              </div>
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
          <div className="panel-kpis">
            <Mini
              title="Warehouse"
              value={
                data.stock.totals.warehouse == null
                  ? null
                  : data.stock.totals.warehouse.toLocaleString()
              }
              source={fieldSource(data.stock, "totals.warehouse")}
            />
            <Mini title="Website" value={data.stock.totals.web.toLocaleString()} />
            <Mini title="Live designs" value={String(data.stock.liveDesigns)} />
          </div>
          <BarList
            rows={data.stock.rows.filter((r) => !row || r.category === row)}
            valueKey="warehouse"
            onClick={(key) => update({ ...search, row: key })}
          />
          {data.stock.rows
            .filter((r) => !row || r.category === row)
            .map((r) => (
              <div className="setting-row" key={r.category}>
                <span>{r.category}</span>
                <strong>
                  {r.web.toLocaleString()} live{r.liveShare == null ? "" : ` · ${r.liveShare}%`}
                </strong>
              </div>
            ))}
          {download(
            data.stock.rows.filter((r) => !row || r.category === row),
            "stock",
          )}
        </>
      )}
      {panel === "fulfilment" && (
        <>
          <div className="panel-kpis">
            <Mini
              title="At risk"
              value={
                data.fulfilment.atRisk.count == null ? null : String(data.fulfilment.atRisk.count)
              }
              source={riskSrc}
            />
            <Mini
              title="Not dispatched"
              value={
                data.fulfilment.atRisk.notDispatched == null
                  ? null
                  : String(data.fulfilment.atRisk.notDispatched)
              }
              source={riskSrc}
            />
            <Mini
              title="Late on road"
              value={
                data.fulfilment.atRisk.lateOnRoad == null
                  ? null
                  : String(data.fulfilment.atRisk.lateOnRoad)
              }
              source={riskSrc}
            />
          </div>
          {searchBox}
          {riskRows.map((r) => (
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
          ))}
          {!riskRows.length && (
            <p className="empty-message">
              {riskSrc?.status === "not_live"
                ? "At-risk orders appear here once PostEx is connected"
                : "No matching at-risk orders"}
            </p>
          )}
          {download(riskRows, "at-risk-orders")}
        </>
      )}
      {panel === "complaints" && (
        <>
          <div className="panel-kpis">
            <Mini
              title="Total"
              value={data.complaints.total == null ? null : String(data.complaints.total)}
              source={compSrc}
            />
            <Mini
              title="Open"
              value={data.complaints.open == null ? null : String(data.complaints.open)}
              source={compSrc}
            />
            <Mini
              title="Last 7 days"
              value={
                data.board.complaints7.total == null ? null : String(data.board.complaints7.total)
              }
              source={compSrc}
            />
          </div>
          {!row && (
            <BarList
              rows={data.complaints.byReason}
              onClick={(key) => update({ ...search, row: key })}
            />
          )}
          <h3 className="mt-6">{row ?? "Latest complaints"}</h3>
          {searchBox}
          {complaintRows.map((r) => (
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
          ))}
          {!complaintRows.length && (
            <p className="empty-message">
              {compSrc?.status === "not_live"
                ? "Complaints appear here once the complaints sheet is connected"
                : "No matching complaints"}
            </p>
          )}
          {download(complaintRows, "complaints")}
        </>
      )}
      {panel === "aov" && (
        <>
          <div className="panel-kpis">
            <Mini title="Orders" value={String(data.board.tiles.orders.value)} />
            <Mini title="Net sales" value={money(data.board.tiles.netSales.value)} />
            <Mini title="Cancelled" value={String(data.channel.cancelled)} />
          </div>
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
          <div className="panel-kpis">
            <Mini title="Sessions" value={String(data.board.tiles.conversion.sessions)} />
            <Mini
              title="Website orders"
              value={String(data.board.tiles.conversion.websiteOrders)}
            />
            <Mini title="Conversion" value={`${data.board.tiles.conversion.value}%`} />
          </div>
          <div className="setting-row">
            <span>Website net sales</span>
            <strong>
              {money(data.channel.rows.find((r) => r.key === "website")?.net ?? null)}
            </strong>
          </div>
        </>
      )}
      {panel === "reports" && <ReportsList />}
      {panel === "alerts" &&
        data.alerts.alerts.map((a, i) => (
          <div className="alert-item" key={`${a.id}-${i}`} onClick={() => open(a.card)}>
            <span className={`alert-icon ${a.severity === "red" ? "red" : ""}`}>!</span>
            <div className="alert-text">
              {a.title}
              <small>{a.body}</small>
            </div>
          </div>
        ))}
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
