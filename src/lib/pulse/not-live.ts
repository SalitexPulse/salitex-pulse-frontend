// "Not live": the server removes every number whose source is not connected and lists it in `fieldSources`
// (see Backend/server/ecom/sources.js). The screens show a dash and a grey pill instead, never a sample or guessed number.
// "checking" = shown like live, but still checked every day against Rasheed's own report (the check week): the screens add a small amber tag.
export type FieldStatus = "live" | "checking" | "not_live" | "sample";
export interface FieldSource {
  status: FieldStatus;
  source: string;
  needs?: string[];
  at?: string | null;
  /** checking only: the first day of the check week and the tolerance (0.03 = within 3% is a match) */
  since?: string;
  tol?: number;
  /** a short remark from the server (e.g. "the latest update failed" or how close a tag-based number is to his sheet) */
  note?: string | null;
}
export type FieldSources = Record<string, FieldSource>;
export interface WithFieldSources {
  fieldSources?: FieldSources;
}

/** The source record of one field, or undefined when the answer says nothing about it (older answers, demo data). */
/** Any server answer may carry `fieldSources`; the bundled sample answers do not. */
export const fieldSource = (
  answer: object | null | undefined,
  path: string,
): FieldSource | undefined => (answer as WithFieldSources | null | undefined)?.fieldSources?.[path];

export const isNotLive = (answer: object | null | undefined, path: string): boolean =>
  fieldSource(answer, path)?.status === "not_live";

/** "Not live · G-Tech"; for a field that needs several sources, the ones that are not live are named by the server (`source`). */
export const notLiveLabel = (fs: FieldSource): string => `Not live · ${fs.source}`;

export const isChecking = (fs: FieldSource | undefined): boolean => fs?.status === "checking";

/** "Live · checking" and its hover text: until when, and what counts as a match. The check week is 7 days from `since`. */
export const checkingLabel = "Live · checking";
export function checkingTip(fs: FieldSource): string {
  const tol = Math.round((fs.tol ?? 0.03) * 100);
  const since = fs.since ? new Date(`${fs.since}T12:00:00Z`) : null;
  if (!since || Number.isNaN(since.getTime())) return `Checked daily against Rasheed's report (within ${tol}% = match)`;
  const until = new Date(since.getTime() + 6 * 86_400_000).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  return `Checked daily against Rasheed's report until ${until} (within ${tol}% = match)`;
}

/** Phone version of the source name: "Meta Ads" -> "Meta", "Shopify Reports" -> "Shopify". Several sources stay short too ("Meta + G-Tech"). */
export const shortSource = (name: string): string =>
  name
    .split(/\s*(?:,|\+|&|\/| and )\s*/)
    .map((n) => n.trim().split(/\s+/)[0] ?? "")
    .filter(Boolean)
    .join(" + ");

/** A number as text, or a dash when it is missing (null) or its source is not live. Never turns a missing number into 0. */
export function shown(
  value: number | string | null | undefined,
  fs?: FieldSource,
  format: (n: number) => string = (n) => n.toLocaleString("en-US"),
): string {
  if (fs?.status === "not_live" || value == null || value === "") return "–";
  return typeof value === "number" ? format(value) : value;
}

/** "Shopify · updated 08:10" for a live field (the time is the last good pull, Karachi time); empty when unknown. */
export function liveStamp(fs: FieldSource | undefined, tz = "Asia/Karachi"): string {
  if (!fs || fs.status !== "live" || !fs.at) return "";
  const t = new Date(fs.at);
  if (Number.isNaN(t.getTime())) return "";
  const hm = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: tz,
  }).format(t);
  return `${fs.source} · updated ${hm}`;
}
