// "Not live": the server removes every number whose source is not connected and lists it in `fieldSources`
// (see Backend/server/ecom/sources.js). The screens show a dash and a grey pill instead, never a sample or guessed number.
export type FieldStatus = "live" | "not_live" | "sample";
export interface FieldSource {
  status: FieldStatus;
  source: string;
  needs?: string[];
  at?: string | null;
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
