import type { ReactNode } from "react";
import {
  type FieldSource,
  checkingLabel,
  checkingTip,
  liveStamp,
  notLiveLabel,
  shortSource,
  shown,
} from "@/lib/pulse/not-live";

/** The one grey pill used everywhere a number has no live source: "Not live · G-Tech". */
export function NotLivePill({
  source,
  why,
  className = "",
}: {
  source: FieldSource;
  why?: string | null;
  className?: string;
}) {
  if (source.status !== "not_live") return null;
  return (
    <span
      className={`chip not-live-chip ${className}`}
      title={why ? `${notLiveLabel(source)}. ${why}` : notLiveLabel(source)}
      data-not-live
    >
      <span className="nl-full">{notLiveLabel(source)}</span>
      <span className="nl-short" aria-hidden="true">
        {shortSource(source.source)}
      </span>
    </span>
  );
}

/** The small amber tag on a number that is live but still in the check week: "Live · checking" (phone: "Checking"). */
export function CheckingPill({ source, className = "" }: { source: FieldSource; className?: string }) {
  if (source.status !== "checking") return null;
  return (
    <span className={`chip checking-chip ${className}`} title={checkingTip(source)} data-checking>
      <span className="nl-full">{checkingLabel}</span>
      <span className="nl-short" aria-hidden="true">
        Checking
      </span>
    </span>
  );
}

/** A whole card or block with no live source: the pill, and one short line on what will appear (never a number). */
export function NotLiveBlock({ source, what }: { source: FieldSource | undefined; what?: string }) {
  return (
    <div className="not-live-block" role="status">
      {source ? (
        <NotLivePill source={source} />
      ) : (
        <span className="chip not-live-chip">Not live</span>
      )}
      {what ? <p>{what}</p> : null}
    </div>
  );
}

/**
 * A number with its source: the value when live, a dash and the pill when not.
 * Live numbers carry no pill; pass `stamp` to add the small "Shopify · updated 08:10" line.
 */
export function SourcedValue({
  value,
  source,
  format,
  stamp = false,
  children,
}: {
  value: number | string | null | undefined;
  source?: FieldSource;
  format?: (n: number) => string;
  stamp?: boolean;
  children?: ReactNode;
}) {
  if (source?.status === "not_live") {
    return (
      <span className="sourced-value">
        <span aria-label="no number">–</span> <NotLivePill source={source} />
      </span>
    );
  }
  const note = stamp ? liveStamp(source) : "";
  return (
    <span className="sourced-value">
      {shown(value, source, format)}
      {children}
      {note ? <span className="sourced-stamp">{note}</span> : null}
    </span>
  );
}
