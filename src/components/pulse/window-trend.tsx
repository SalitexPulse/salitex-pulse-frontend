// The default part of every window (Round 7 · R4): the number's last 30 days as a line you can tap point by point, and a line saying
// which source is missing when the history does not exist yet. Never an invented series.
import { useQuery } from "@tanstack/react-query";
import { money } from "@/data/queries";
import { onlineRows, reportQuery } from "@/data/report";
import { fieldSource } from "@/lib/pulse/not-live";
import { NotLiveBlock } from "./not-live";
import { Sparkline } from "./graphics";
import { useLayerActions } from "./hooks";

type Series = {
  points: { day: string; value: number }[];
  format: (v: number) => string;
  label: string;
  color: string;
};
const n = (v: number) => Math.round(v).toLocaleString("en-PK");

/** What each window can draw from the daily report; null = no history yet (the reason is in WAITING). */
const WAITING: Record<string, string> = {
  stock: "Stock history builds up from the daily snapshots (one a day).",
  "r-stock": "Stock history builds up from the daily snapshots (one a day).",
  bestsellers: "30-day sales per design appear once the server sends the history.",
  "r-collections": "30-day sales per collection appear once collections are connected.",
  fulfilment: "Order journey history appears once PostEx is connected.",
  complaints: "Complaint history appears once the complaints sheet is connected.",
};

export function DefaultTrend({
  panel: panelIn,
  row: rowIn,
}: {
  panel: string | undefined;
  row: string | undefined;
}) {
  // the "Placed" step of the order funnel is the orders-a-day line; the other steps have no daily history yet
  const placed = panelIn === "fulfilment" && rowIn === "placed";
  const panel = placed ? "orders" : panelIn;
  const row = placed ? undefined : rowIn;
  const { data: r } = useQuery(reportQuery);
  const { open } = useLayerActions();
  if (!panel || !r || panel === "reports" || panel === "alerts") return null;
  // the target window already shows every day as bars
  if ((panel === "r-target" || panel === "r-days") && !row) return null;
  const rows = onlineRows(r);
  const days = r.daily.map((d) => d.date);
  const pick = (f: (i: number) => number | null): { day: string; value: number }[] =>
    days.flatMap((day, i) => {
      const v = f(i);
      return v == null ? [] : [{ day, value: v }];
    });
  let s: Series | null = null;
  let missing: string | undefined =
    panelIn === "fulfilment" && rowIn
      ? "Daily history of this step starts once each day's journey is saved."
      : WAITING[panel];
  if (panel === "orders")
    s = {
      label: "Orders a day",
      color: "var(--emerald)",
      format: (v) => `${n(v)} orders`,
      points: pick((i) => rows[i]?.orders ?? null),
    };
  else if (panel === "conversion")
    s = {
      label: "Conversion a day",
      color: "var(--indigo)",
      format: (v) => `${v.toFixed(2)}%`,
      points: pick((i) => rows[i]?.crPct ?? null),
    };
  else if (panel === "aov")
    s = {
      label: "Average order",
      color: "var(--saffron)",
      format: (v) => `Rs ${n(v)}`,
      points: pick((i) => rows[i]?.aov ?? null),
    };
  else if (panel === "ads") {
    const pts = pick((i) => rows[i]?.spend ?? null);
    if (pts.length)
      s = { label: "Ad spend a day", color: "var(--indigo)", format: (v) => money(v), points: pts };
    else
      return (
        <div className="default-trend">
          <NotLiveBlock
            source={fieldSource(r, "online[].spend")}
            what="Ad spend for the last 30 days appears here once Meta Ads is connected."
          />
        </div>
      );
  } else if (panel === "r-channels" && row) {
    const list = row.toLowerCase().startsWith("sana")
      ? r.sanaullah
      : row.toLowerCase().startsWith("daraz")
        ? r.daraz
        : null;
    if (list)
      s = {
        label: `${row} a day`,
        color: "var(--emerald)",
        format: (v) => money(v),
        points: pick((i) => list[i]?.value ?? null),
      };
    else if (row.toLowerCase().startsWith("laam"))
      missing = "LAAM's own sales appear once its portal is connected.";
    else
      s = {
        label: "Net sale a day",
        color: "var(--primary)",
        format: (v) => money(v),
        points: pick((i) => rows[i]?.net ?? null),
      };
  } else if (!WAITING[panel] && !row)
    s = {
      label: "Net sale a day",
      color: "var(--primary)",
      format: (v) => money(v),
      points: pick((i) => rows[i]?.net ?? null),
    };
  if (!s || s.points.length < 2)
    return missing ? <p className="spark-empty default-trend">{missing}</p> : null;
  return (
    <div className="default-trend">
      <h3 className="panel-h">
        {s.label} · last {s.points.length} days
      </h3>
      <Sparkline
        points={s.points}
        color={s.color}
        height={64}
        format={s.format}
        inner
        onPick={(i) => {
          const day = s?.points[i]?.day;
          if (day) open("r-days", day, row ? `${panel}:${row}` : panel);
        }}
      />
    </div>
  );
}
