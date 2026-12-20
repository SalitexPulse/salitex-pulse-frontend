// Round 8 (R3): the small purposeful visuals every window is built from (see STL/reference/infographic-style-reference.jpeg):
// a donut with the big figure in the middle and a dotted legend beside it. One shared piece, so all windows read the same.
import { label } from "@/data/queries";
import { Donut } from "./graphics";

const COLORS = [
  "var(--primary)",
  "var(--emerald)",
  "var(--saffron)",
  "var(--indigo)",
  "var(--plum, #6d3a86)",
];
const REST = "rgba(35,31,32,.28)";

type Row = Record<string, unknown>;
const keyOf = (r: Row) => String(r["key"] ?? r["category"] ?? "");

/**
 * Donut of the top parts + legend rows (dot, name, share, value). Tapping a legend row opens that part, like the bars did.
 * Shows nothing when there is nothing to share (no rows, or every value 0).
 */
export function ShareSplit({
  rows,
  valueKey,
  format,
  onPick,
  centerLabel,
  centerFormat,
  size = 112,
  max = 5,
}: {
  rows: Row[];
  valueKey: string;
  format: (n: number) => string;
  onPick?: (key: string) => void;
  centerLabel?: string;
  /** a shorter way to write the total in the middle of the ring (the legend keeps `format`) */
  centerFormat?: (n: number) => string;
  size?: number;
  max?: number;
}) {
  const parts = rows
    .map((r) => ({ key: keyOf(r), value: Number(r[valueKey]) }))
    .filter((p) => Number.isFinite(p.value) && p.value > 0);
  const total = parts.reduce((s, p) => s + p.value, 0);
  if (!parts.length || total <= 0) return null;
  const top = parts.slice(0, max);
  const other = parts.slice(max).reduce((s, p) => s + p.value, 0);
  const shown = other > 0 ? [...top, { key: "", value: other }] : top;
  const named = (k: string, i: number) => (k ? label(k) : i >= max ? "Others" : "");
  return (
    <div className="share-split">
      <Donut
        size={size}
        stroke={14}
        center={(centerFormat ?? format)(total)}
        {...(centerLabel ? { sub: centerLabel } : {})}
        parts={shown.map((p, i) => ({
          value: p.value,
          color: p.key ? (COLORS[i % COLORS.length] ?? REST) : REST,
          label: named(p.key, i),
        }))}
      />
      <ul className="share-legend">
        {shown.map((p, i) => {
          const pct = (p.value / total) * 100;
          const body = (
            <>
              <i style={{ background: p.key ? (COLORS[i % COLORS.length] ?? REST) : REST }} />
              <span className="share-name">{named(p.key, i)}</span>
              <span className="share-bar">
                <span
                  style={{
                    width: `${Math.max(3, pct)}%`,
                    background: p.key ? (COLORS[i % COLORS.length] ?? REST) : REST,
                  }}
                />
              </span>
              <b>{pct >= 10 ? Math.round(pct) : pct.toFixed(1)}%</b>
              <em>{format(p.value)}</em>
            </>
          );
          return (
            <li key={p.key || "others"}>
              {p.key && onPick ? (
                <button type="button" data-zoom="" onClick={() => onPick(p.key)}>
                  {body}
                </button>
              ) : (
                <div>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** "n of m" as a row of dots (filled = n): small, countable, no words. */
export function DotMeter({
  n,
  of,
  tone = "var(--primary)",
}: {
  n: number;
  of: number;
  tone?: string;
}) {
  const m = Math.max(1, Math.min(of, 12));
  const on = Math.round((Math.max(0, Math.min(n, of)) / Math.max(of, 1)) * m);
  return (
    <span className="dot-meter" role="img" aria-label={`${n} of ${of}`}>
      {Array.from({ length: m }, (_, i) => (
        <i key={i} style={i < on ? { background: tone } : undefined} />
      ))}
    </span>
  );
}
