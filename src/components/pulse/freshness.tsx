// "Updated 2 min ago" chip (ported from Ahmed's dashboard). Live under 15 min, amber under 60, red after, so old
// numbers never look live. A pulsing dot shows only while the numbers are live.
import { useEffect, useState } from "react";

export type FreshState = "live" | "late" | "stale" | "none";
export function freshness(takenAt: string | number | Date | null | undefined, now = Date.now()) {
  if (!takenAt) return { state: "none" as FreshState, minutes: null };
  const minutes = Math.max(0, Math.floor((now - new Date(takenAt).getTime()) / 60000));
  return {
    state: (minutes < 15 ? "live" : minutes < 60 ? "late" : "stale") as FreshState,
    minutes,
  };
}
const PKT = 5 * 3600e3;
export const clock = (t: string | number | Date) =>
  new Date(new Date(t).getTime() + PKT).toISOString().slice(11, 16);
export function ago(t: string | number | Date, now = Date.now()) {
  const m = Math.max(0, Math.round((now - new Date(t).getTime()) / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const d = Math.round(h / 24);
  return `${d} ${d === 1 ? "day" : "days"} ago`;
}
export function useNow(every = 30000) {
  const [t, setT] = useState(() => Date.now());
  useEffect(() => {
    const i = setInterval(() => setT(Date.now()), every);
    return () => clearInterval(i);
  }, [every]);
  return t;
}

export function Freshness({
  takenAt,
  offline = false,
}: {
  takenAt: string | number | Date | null | undefined;
  offline?: boolean;
}) {
  const now = useNow();
  const f = freshness(takenAt, now);
  const state: FreshState = offline ? "stale" : f.state;
  const text =
    state === "none"
      ? "Waiting for first numbers"
      : offline
        ? `Offline · numbers from ${clock(takenAt!)}`
        : state === "stale"
          ? `Last update ${clock(takenAt!)}`
          : `Updated ${ago(takenAt!, now)}`;
  return (
    <span className={`chip fresh-chip ${state}`} role="status" aria-live="polite">
      <span className="fresh-dot">
        {state === "live" && <i className="live-ping" />}
        <i />
      </span>
      {text}
    </span>
  );
}

/** The database is over its limit (or not reachable): the numbers on screen are the last good ones. Amber, never "live". */
export function PausedChip({ at }: { at: string | number | Date | null | undefined }) {
  return (
    <span
      className="chip fresh-chip late"
      role="status"
      aria-live="polite"
      title="Numbers are paused: the database limit is reached. They come back by themselves."
    >
      <span className="fresh-dot">
        <i />
      </span>
      {at ? `Paused · last good ${clock(at)}` : "Numbers paused"}
    </span>
  );
}

/** Full-width note under the header when numbers are old or the phone is offline. */
export function FreshnessBanner({
  takenAt,
  offline = false,
}: {
  takenAt: string | number | Date | null | undefined;
  offline?: boolean;
}) {
  const now = useNow();
  const f = freshness(takenAt, now);
  if (!offline && (f.state === "live" || f.state === "none")) return null;
  const bad = offline || f.state === "stale";
  const msg = offline
    ? "No internet on this phone. Showing your last numbers."
    : f.state === "stale"
      ? `GTech has not sent new numbers since ${clock(takenAt!)}. STL has been told.`
      : `Numbers are ${f.minutes} min old. The next update should come soon.`;
  return <div className={`fresh-banner anim-in ${bad ? "stale" : "late"}`}>{msg}</div>;
}

/**
 * The chip for a DAILY feed (Shopify): the time of the last GOOD update, from the server, never the time this page was opened.
 * Live under 30 h, amber under 54 h (one missed run), red after. If the latest run failed the server's note is the hover text.
 */
export function LastUpdated({
  source,
  at,
  note,
  offline = false,
}: {
  source: string;
  at: string | null | undefined;
  note?: string | null | undefined;
  offline?: boolean;
}) {
  const now = useNow(60000);
  if (!at) return <Freshness takenAt={null} offline={offline} />;
  const hours = Math.max(0, (now - new Date(at).getTime()) / 3600e3);
  const state: FreshState = offline ? "stale" : hours < 30 ? "live" : hours < 54 ? "late" : "stale";
  const sameDay =
    new Date(now + PKT).toISOString().slice(0, 10) ===
    new Date(new Date(at).getTime() + PKT).toISOString().slice(0, 10);
  const when = sameDay
    ? clock(at)
    : `${new Date(new Date(at).getTime() + PKT).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })} ${clock(at)}`;
  const text = offline ? `Offline · numbers from ${when}` : `${source} · updated ${when}`;
  return (
    <span
      className={`chip fresh-chip ${state}`}
      role="status"
      aria-live="polite"
      title={note ?? undefined}
    >
      <span className="fresh-dot">
        {state === "live" && <i className="live-ping" />}
        <i />
      </span>
      {text}
    </span>
  );
}
