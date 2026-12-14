// The report maths, tested on a SAMPLE report (invented numbers from the server's generator).
// The same checks against the real numbers live in src/test/private/ (git-ignored, reads ../private_data).
import { describe, expect, it } from "vitest";
import { money } from "@/data/queries";
import fixture from "./fixtures/sample-report.json";
import type { ReportData } from "@/data/report/types";
import {
  adsMonth,
  channels,
  collectionsView,
  mixRows,
  onlineRows,
  reportAlerts,
  stockView,
  targetPace,
  yesterday,
} from "@/data/report";

const r = fixture as unknown as ReportData;
const sum = <T>(rows: T[], f: (x: T) => number | null) => rows.reduce((s, x) => s + (f(x) ?? 0), 0);

describe("the sample report agrees with itself like a real one must", () => {
  it("daily sales equal the online net of the same day, and the target cells", () => {
    expect(r.daily).toHaveLength(r.online.length);
    r.online.forEach((o, i) => expect(o.net).toBe(r.daily[i]!.value));
    expect(sum(r.daily, (d) => d.value)).toBe(r.target.achieved);
    expect(sum(r.daily, (d) => d.suits)).toBe(r.target.units);
    expect(r.target.monthly - r.target.achieved).toBe(r.target.remaining);
  });
  it("each platform row is the total of its daily rows", () => {
    const p = (name: string) => r.platforms.find((x) => x.platform.startsWith(name))!;
    expect(p("Online").orders).toBe(sum(r.online, (o) => o.orders));
    expect(p("Online").value).toBe(sum(r.online, (o) => o.net - o.marketplaces));
    expect(p("Sanaullah").value).toBe(sum(r.sanaullah, (d) => d.value));
    expect(p("Daraz").orders).toBe(sum(r.daraz, (d) => d.orders));
    expect(p("LAAM").orders).toBe(sum(r.laam, (d) => d.units));
  });
  it("marketplaces on the website sheet are Sanaullah plus Daraz", () => {
    r.online.forEach((o, i) =>
      expect(o.marketplaces).toBe(r.sanaullah[i]!.value + r.daraz[i]!.value),
    );
  });
  it("stock totals match by type, category and location, and after discount = retail - discount", () => {
    const qty = (rows: { qty: number }[]) => sum(rows, (x) => x.qty);
    expect(qty(r.stockByCategory)).toBe(qty(r.stockByType));
    expect(qty(r.stockByLocation)).toBe(qty(r.stockByType));
    for (const rows of [r.stockByType, r.stockByCategory, r.stockByLocation])
      for (const x of rows) expect(x.retail - x.discount).toBe(x.afterDiscount);
  });
  it("product mix adds up to the suits sold", () => {
    expect(sum(Object.values(r.mixYesterday), (x) => x)).toBe(r.daily.at(-1)!.suits);
    expect(sum(Object.values(r.mixMonth), (x) => x)).toBe(r.target.units);
    expect(r.mixSplit.month.onSale + r.mixSplit.month.fullPrice).toBe(r.target.units);
  });
});

describe("derived numbers are recomputed from the base columns", () => {
  it("daily ratios", () => {
    const rows = onlineRows(r);
    const o = r.online[3]!;
    const x = rows[3]!;
    expect(x.finalNet).toBe(o.net - o.marketplaces);
    expect(x.aov).toBe(Math.round((o.net - o.marketplaces) / o.orders));
    expect(x.cpo).toBe(Math.round(o.spend! / o.orders));
    expect(x.crPct).toBeCloseTo((o.orders / o.traffic!) * 100, 6);
    expect(x.roi).toBeCloseTo((o.net - o.marketplaces) / o.spend!, 6);
    expect(x.returnPct).toBeCloseTo(((o.gtechReturn ?? 0) / o.gtechSale!) * 100, 6);
  });
  it("month ratios", () => {
    const a = adsMonth(r);
    const net = sum(r.online, (o) => o.net - o.marketplaces);
    const spend = sum(r.online, (o) => o.spend);
    const orders = sum(r.online, (o) => o.orders);
    expect(a.spend).toBe(spend);
    expect(a.net).toBe(net);
    expect(a.cpo).toBe(Math.round(spend / orders));
    expect(a.aov).toBe(Math.round(net / orders));
    expect(a.roi).toBeCloseTo(net / spend, 6);
    expect(a.costPct).toBeCloseTo((spend / net) * 100, 6);
    expect(a.upt).toBeCloseTo(sum(r.daily, (d) => d.suits) / orders, 6);
    expect(a.returnPct).toBeCloseTo(
      (sum(r.online, (o) => o.gtechReturn) / sum(r.online, (o) => o.gtechSale)) * 100,
      6,
    );
  });
  it("yesterday against the 7 days before", () => {
    const y = yesterday(r);
    const last = r.daily.at(-1)!;
    const prev = r.daily.slice(-8, -1);
    const avg = sum(prev, (d) => d.value) / 7;
    expect([y.date, y.suits, y.value]).toEqual([last.date, last.suits, last.value]);
    expect(y.vsWeekPct).toBe(Math.round((last.value / avg - 1) * 100));
    expect(y.unstitchedPct).toBe(Math.round((r.mixYesterday["Unstitched"]! / last.suits) * 100));
  });
  it("channels: blended spend adds LAAM's 15%", () => {
    const c = channels(r);
    const laam = r.platforms.find((p) => p.platform.startsWith("LAAM"))!;
    expect(c.orders).toBe(sum(r.platforms, (p) => p.orders));
    expect(c.value).toBe(sum(r.platforms, (p) => p.value));
    expect(c.blendedSpend).toBe(c.reportedSpend! + Math.round(laam.value! * 0.15));
    expect(c.blendedPct!).toBeGreaterThan(c.reportedPct!);
  });
  it("target pace", () => {
    const t = targetPace(r);
    expect(t.achievedPct).toBe(Math.round((t.achieved / t.monthly) * 100));
    expect(t.forecastGap).toBe(t.forecast - t.monthly);
    expect(t.requiredVsAvg).toBeCloseTo(t.remainingPerDay / t.avgPerDay, 6);
  });
  it("mix rows are percentages that total 100", () => {
    const rows = mixRows(r);
    expect(rows).toHaveLength(Object.keys(r.mixMonth).length);
    expect(sum(rows, (x) => x.monthPct)).toBeCloseTo(100, 6);
    expect(sum(rows, (x) => x.yesterdayPct)).toBeCloseTo(100, 6);
  });
  it("each collection adds up from its designs", () => {
    const view = collectionsView(r);
    expect(view).toHaveLength(r.collections.length);
    for (const c of view) {
      const src = r.collections.find((x) => x.name === c.name)!;
      expect(c.added).toBe(sum(src.designs, (d) => d.added));
      expect(c.sold).toBe(sum(src.designs, (d) => d.sold));
      expect(c.value).toBe(sum(src.designs, (d) => d.sold * d.price));
      expect(c.soldPct).toBe(c.added ? Math.round((c.sold / c.added) * 100) : 0);
    }
    const sorted = view.map((c) => c.yesterday);
    expect(sorted).toEqual([...sorted].sort((a, b) => b - a));
  });
  it("stock view totals and the GTech gap", () => {
    const v = stockView(r);
    expect(v.totals.qty).toBe(sum(r.stockByType, (t) => t.qty));
    expect(v.totals.diff).toBe(sum(r.stockByLocation, (l) => l.qty - l.gtechQty!));
    expect(v.totals.gtechQty).toBe(sum(r.stockByLocation, (l) => l.gtechQty));
    expect(v.types[0]!.afterDiscount).toBeGreaterThanOrEqual(v.types.at(-1)!.afterDiscount);
  });
});

describe("alerts", () => {
  it("use the ecom_ prefix, at most five, and say why", () => {
    const a = reportAlerts(r);
    expect(a.length).toBeGreaterThan(0);
    expect(a.length).toBeLessThanOrEqual(5);
    for (const x of a) expect(x.id.startsWith("ecom_")).toBe(true);
  });
  it("a month target alert appears exactly when the forecast is short", () => {
    const short = reportAlerts(r).some((x) => x.id === "ecom_target");
    expect(short).toBe(targetPace(r).forecastGap < 0);
    const ahead = { ...r, target: { ...r.target, forecast: r.target.monthly + 1 } };
    expect(reportAlerts(ahead).some((x) => x.id === "ecom_target")).toBe(false);
  });
  it("a GTech vs website alert appears when the stock differs", () => {
    expect(stockView(r).totals.diff! < 0).toBe(
      reportAlerts(r).some((x) => x.id === "ecom_stock_gap"),
    );
  });
});

describe("Not live: a missing figure is never counted as 0", () => {
  const notLiveReport = (): ReportData => ({
    ...r,
    fieldSources: {
      "online[].finalNet": { status: "not_live", source: "Market Places check" },
      "online[].spend": { status: "not_live", source: "Meta Ads" },
    },
    online: r.online.map((o) => ({
      ...o,
      spend: null,
      gtechSale: null,
      gtechReturn: null,
      margin: null,
    })),
    stockByLocation: r.stockByLocation.map((l) => ({ ...l, gtechQty: null })),
    platforms: r.platforms.map((p) =>
      p.platform.startsWith("LAAM")
        ? { ...p, orders: null, value: null, spend: null }
        : p.platform === "Online"
          ? { ...p, spend: null }
          : p,
    ),
  });
  it("ratios that need spend, Final Net or G-Tech are null, ratios that do not stay", () => {
    const x = onlineRows(notLiveReport())[3]!;
    expect([
      x.finalNet,
      x.finalGross,
      x.aov,
      x.asp,
      x.cpo,
      x.costPct,
      x.roi,
      x.returnPct,
      x.gtechNet,
    ]).toEqual([null, null, null, null, null, null, null, null, null]);
    expect(x.crPct).not.toBeNull();
    expect(x.upt).not.toBeNull();
  });
  it("month totals: null where an input is not live", () => {
    const a = adsMonth(notLiveReport());
    expect([
      a.spend,
      a.net,
      a.costPct,
      a.cpo,
      a.roi,
      a.aov,
      a.asp,
      a.gtechSale,
      a.returnPct,
    ]).toEqual([null, null, null, null, null, null, null, null, null]);
    expect(a.orders).toBeGreaterThan(0);
    expect(a.crPct).not.toBeNull();
    const c = channels(notLiveReport());
    expect([c.value, c.reportedSpend, c.blendedSpend]).toEqual([null, null, null]);
    expect(c.orders).toBe(
      sum(
        r.platforms.filter((p) => !p.platform.startsWith("LAAM")),
        (p) => p.orders,
      ),
    ); // the live channels only
  });
  it("stock gap and the ad alert are not shown without their sources", () => {
    const v = stockView(notLiveReport());
    expect([v.totals.diff, v.totals.gtechQty, v.locations[0]!.diff]).toEqual([null, null, null]);
    const ids = reportAlerts(notLiveReport()).map((x) => x.id);
    expect(ids).not.toContain("ecom_stock_gap");
    expect(ids).not.toContain("ecom_ads");
  });
  it("money of a missing number is a dash, never 0 or a word", () => {
    expect(money(null)).toBe("–");
    expect(money(0)).toBe("Rs 0");
  });
});
