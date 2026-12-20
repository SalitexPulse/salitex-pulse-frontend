import { queryOptions } from "@tanstack/react-query";
import * as api from "./api";
import * as owner from "./owner";
/** Screens ask once when they open and then rest 15 minutes: the server builds its answers once a day, so asking more often only costs transfer. A database limit is not retried. */
const retryUnlessPaused = (count: number, error: unknown) => !api.dbPaused(error) && count < 2;
export const pulseQuery = queryOptions({
  queryKey: ["pulse", "server-v2"],
  staleTime: 900_000,
  refetchOnWindowFocus: false,
  retry: retryUnlessPaused,
  gcTime: 86_400_000,
  networkMode: "always",
  queryFn: async () => {
    const board = await api.getBoard();
    const [
      channel,
      city,
      hour,
      collection,
      ads,
      bestsellers,
      design,
      stock,
      fulfilment,
      complaints,
      orders,
      reports,
      settings,
      alerts,
    ] = await Promise.all([
      api.getSales("channel"),
      api.getSales("city"),
      api.getSales("hour"),
      api.getSales("collection"),
      api.getAds(),
      api.getBestSellers(),
      api.sampleMode() ? api.getDesign("SLX-2231") : Promise.resolve(null),
      api.getStock(),
      api.getFulfilment(),
      api.getComplaints(),
      api.getOrders(),
      api.getReports(),
      api.getSettings(),
      api.getAlerts(board),
    ]);
    return {
      board,
      channel,
      city,
      hour,
      collection,
      ads,
      bestsellers,
      design,
      stock,
      fulfilment,
      complaints,
      orders,
      reports,
      settings,
      alerts,
    };
  },
});

/** Ahmed's data (his own login only): the STL server's /api/pulse + alerts + settings + the 30-day trends. */
export const ownerQuery = queryOptions({
  queryKey: ["owner", "sample-v1"],
  staleTime: 900_000,
  refetchOnWindowFocus: false,
  retry: retryUnlessPaused,
  gcTime: 86_400_000,
  networkMode: "always",
  queryFn: async () => {
    const [pulse, alerts, settings, ...trends] = await Promise.all([
      owner.getPulse(),
      owner.getOwnerAlerts(),
      owner.getOwnerSettings(),
      ...owner.TREND_KEYS.map((k) => owner.getTrend(k)),
    ]);
    return {
      pulse,
      alerts,
      settings,
      trends: Object.fromEntries(owner.TREND_KEYS.map((k, i) => [k, trends[i]])) as Record<
        owner.TrendKey,
        owner.TrendPoint[]
      >,
    };
  },
});

/** `from` = the window to go back to ("r-channels:Online"): a day opened from a chart inside another window returns there. */
export type PulseSearch = { panel?: string; by?: string; row?: string; q?: string; from?: string };
export function validatePulseSearch(raw: Record<string, unknown>): PulseSearch {
  const result: PulseSearch = {};
  for (const key of ["panel", "by", "row", "q", "from"] as const)
    if (typeof raw[key] === "string") result[key] = raw[key];
  return result;
}
/** Money for screens. null = "not connected" (never 0). Negative values keep a true minus sign: "Rs −3,283". */
export const money = (n: number | null, precise = false) => {
  if (n === null || n === undefined || Number.isNaN(n)) return "–";
  const sign = n < 0 ? "−" : "";
  const v = Math.abs(n);
  if (precise) return `${sign}Rs ${v.toLocaleString("en-PK")}`;
  if (v >= 10_000_000) return `${sign}Rs ${(v / 10_000_000).toFixed(1)} crore`;
  if (v >= 100_000) return `${sign}Rs ${(v / 100_000).toFixed(1)} lakh`;
  return `${sign}Rs ${v.toLocaleString("en-PK")}`;
};
/** How many of the watched best-sellers are under Basit's own red limit (days of cover). */
export const lowCover = (rows: { cover: number | null }[], red: number) =>
  rows.filter((r) => r.cover != null && r.cover < red).length;
export const label = (s: string | number) =>
  typeof s === "number"
    ? `${s}:00`
    : s === "abroad"
      ? "International"
      : s.charAt(0).toUpperCase() + s.slice(1).replaceAll("_", " ");
