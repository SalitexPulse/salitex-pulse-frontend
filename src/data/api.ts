import sample from "./sample.json";
import { biometricError } from "@/lib/pulse/biometric";
export type Owner = {
  name: "Basit" | "Ahmed";
  view: "ecommerce" | "business";
  signedAt: number;
  method: "pin" | "passkey";
};
/** The bundled sample answers are only for tests, `npm run build:demo` and the address `?demo`. Everywhere else Basit's screens read the STL server. */
export const sampleMode = () =>
  import.meta.env.MODE === "test" ||
  import.meta.env.MODE === "demo" ||
  (typeof location !== "undefined" && new URLSearchParams(location.search).has("demo"));
type Sample = typeof sample;
/** What the server sends has the sample's shape, plus `fieldSources` (read with fieldSource() in not-live.ts). */
type Answer<K extends keyof Sample> = Sample[K];
const qs = (params: Record<string, string | number | undefined>) => {
  const q = Object.entries(params)
    .filter(([, v]) => v !== undefined && v !== "")
    .map(([k, v]) => `${k}=${encodeURIComponent(String(v))}`)
    .join("&");
  return q ? `?${q}` : "";
};
export const getBoard = async () =>
  sampleMode() ? sample.board : apiGet<Answer<"board">>("/api/ecom/board");
export const getSales = async (by: "channel" | "city" | "hour" | "collection") =>
  sampleMode()
    ? sample[`sales-by-${by}`]
    : apiGet<Answer<"sales-by-channel">>(`/api/ecom/sales${qs({ by })}`);
export const getAds = async (days = 7) =>
  sampleMode()
    ? sample["ads-7-days"]
    : apiGet<Answer<"ads-7-days">>(`/api/ecom/ads${qs({ days })}`);
export const getBestSellers = async () =>
  sampleMode() ? sample.bestsellers : apiGet<Answer<"bestsellers">>("/api/ecom/bestsellers");
/** One design (its own 30 days). null when the server does not know the code. */
export const getDesign = async (code: string) => {
  if (sampleMode()) return code === "SLX-2231" ? sample["design-SLX-2231"] : null;
  try {
    return await apiGet<Answer<"design-SLX-2231">>(`/api/ecom/design${qs({ code })}`);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
};
export const getStock = async () =>
  sampleMode() ? sample.stock : apiGet<Answer<"stock">>("/api/ecom/stock");
export const getFulfilment = async (days = 30) =>
  sampleMode()
    ? sample.fulfilment
    : apiGet<Answer<"fulfilment">>(`/api/ecom/fulfilment${qs({ days })}`);
export const getComplaints = async (days = 30) =>
  sampleMode()
    ? sample.complaints
    : apiGet<Answer<"complaints">>(`/api/ecom/complaints${qs({ days })}`);
type OrderRow = (typeof sample)["orders-all"]["rows"][number];
/** Orders for layer 3. Unfiltered = yesterday's full list. Same shape as the API: { from, to, total, sample, rows }. The server sends the city only, never a customer's name, phone or address. */
export const getOrders = async (filters: Record<string, string> = {}) => {
  const { channel, city, status, design, q } = filters;
  if (!sampleMode())
    return apiGet<Answer<"orders-all">>(
      `/api/ecom/orders${qs({ channel, city, status, design, q })}`,
    );
  // a dedicated file exists for "returned orders in Hyderabad": keep its own total (it holds the last month)
  if (city === "Hyderabad" && status === "returned" && !channel && !design && !q)
    return sample["orders-hyderabad"];
  const base = sample["orders-all"];
  if (!channel && !city && !status && !design && !q) return base;
  const needle = q?.toLowerCase();
  const rows = base.rows.filter(
    (r: OrderRow) =>
      (!channel || r.channel === channel) &&
      (!city || r.city === city) &&
      (!status || r.status === status) &&
      (!design || r.items.some((i) => i.design === design)) &&
      (!needle ||
        String(r.orderNo).toLowerCase().includes(needle) ||
        String(r.city ?? "")
          .toLowerCase()
          .includes(needle)),
  );
  return { ...base, total: rows.length, rows };
};
export const getReports = async () =>
  sampleMode() ? sample.reports : apiGet<Answer<"reports">>("/api/ecom/reports");
export type EcomSettings = (typeof sample)["settings"]["settings"];
/** Where the first demo kept Basit's targets (in his browser). They now live on the server; anything found here is moved once. */
const ECOM_KEY = "pulse-ecom-settings";
/** Last targets loaded from the server: a read-only copy so the cards still use them offline. */
const TARGETS_CACHE = "pulse-targets";
let lastTargets: EcomSettings | null = null;
const withDefaults = (s: Partial<EcomSettings>) =>
  ({ ...sample.settings.settings, ...s }) as EcomSettings;
export const ecomSettings = (): EcomSettings =>
  withDefaults(lastTargets ?? read<Partial<EcomSettings>>(TARGETS_CACHE, {}));
const keepTargets = (s: EcomSettings) => {
  lastTargets = s;
  store.set(TARGETS_CACHE, JSON.stringify(s));
  return s;
};
/** Basit's targets (same limits as the server's server/ecom/settings.js). */
export const ECOM_RULES = {
  monthlySalesTarget: [1_000_000, 1_000_000_000],
  dailySalesTarget: [100_000, 100_000_000],
  adCostTargetPct: [1, 100],
  coverRedDays: [1, 90],
  deliveryPromiseDays: [1, 30],
} as const;
export function cleanEcomSettings(
  input: Partial<EcomSettings>,
  current: EcomSettings,
): { value: EcomSettings } | { error: string } {
  const out = { ...current };
  for (const [k, [lo, hi]] of Object.entries(ECOM_RULES) as [
    keyof typeof ECOM_RULES,
    readonly [number, number],
  ][]) {
    if (input[k] === undefined) continue;
    const n = Number(input[k]);
    if (!Number.isFinite(n) || n < lo || n > hi)
      return { error: `${k} must be between ${lo} and ${hi}` };
    out[k] = n;
  }
  for (const k of ["quietStart", "quietEnd"] as const) {
    if (input[k] === undefined) continue;
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(input[k])))
      return { error: "Times must look like 08:00" };
    out[k] = String(input[k]);
  }
  if (out.coverAmberDays < out.coverRedDays) out.coverAmberDays = out.coverRedDays;
  return { value: out };
}
let migrated = false;
/** Targets saved in the browser by the first demo: send them to the server once, then forget them. */
async function migrateLocalTargets(server: EcomSettings) {
  if (migrated) return;
  migrated = true;
  const local = read<Partial<EcomSettings>>(ECOM_KEY, {});
  const changed = (Object.keys(ECOM_RULES) as (keyof typeof ECOM_RULES)[]).filter(
    (k) => local[k] !== undefined && local[k] !== server[k],
  );
  try {
    if (changed.length) {
      // cleaned against the server's values, so a "low" limit above the amber limit moves the amber limit with it
      const cleaned = cleanEcomSettings(
        Object.fromEntries(changed.map((k) => [k, local[k]])) as Partial<EcomSettings>,
        server,
      );
      if ("value" in cleaned) {
        const r = await call<{ settings: Partial<EcomSettings> }>(
          "PUT",
          "/api/ecom/settings",
          cleaned.value,
        );
        keepTargets(withDefaults(r.settings));
      }
    }
    store.del(ECOM_KEY);
  } catch {
    migrated = false; // try again the next time the settings load
  }
}
/** Basit's targets from the server. Offline or on a hiccup: the last ones loaded (or the built-in defaults). */
export const getSettings = async () => {
  try {
    const r = await call<{ settings: Partial<EcomSettings> }>("GET", "/api/ecom/settings");
    const settings = keepTargets(withDefaults(r.settings));
    void migrateLocalTargets(settings);
    return { ...sample.settings, settings };
  } catch {
    return { ...sample.settings, settings: ecomSettings() };
  }
};
export async function saveEcomSettings(input: Partial<EcomSettings>) {
  if (typeof navigator !== "undefined" && !navigator.onLine)
    throw new ApiError("Connect to save", 0);
  const cleaned = cleanEcomSettings(input, ecomSettings());
  if ("error" in cleaned) throw new Error(cleaned.error);
  const r = await call<{ settings: Partial<EcomSettings> }>(
    "PUT",
    "/api/ecom/settings",
    cleaned.value,
  );
  return { settings: keepTargets(withDefaults(r.settings)) };
}
/** Best-seller cover colour from Basit's own limit: red under the limit, amber under the amber limit. */
export const coverState = (days: number | null, red: number, amber: number) =>
  days == null ? "none" : days < red ? "red" : days < amber ? "amber" : "green";
/** Basit's open alerts are part of the board answer. */
export const getAlerts = async (board?: { alerts?: Answer<"alerts">["alerts"] }) =>
  sampleMode() ? sample.alerts : { alerts: (board ?? (await getBoard())).alerts ?? [] };
const read = <T>(key: string, fallback: T): T => {
  try {
    return (JSON.parse(localStorage.getItem(key) || "null") as T) ?? fallback;
  } catch {
    return fallback;
  }
};
/* ───────── Sign-in: the STL server owns PINs, sessions and Face ID ─────────
   The browser holds no PIN and no token (the session is an HttpOnly cookie it cannot read).
   Only a harmless hint (name + view) is kept so the app can open offline with its cached numbers. */
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public data: Record<string, unknown> = {},
  ) {
    super(message);
  }
}
let current: Owner | null = null;
let deviceList: Device[] = [];
const HINT = "pulse-hint";
const FACE_HINT = "pulse-faceid";
const store = {
  get: (k: string) => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  set: (k: string, v: string) => {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* private mode */
    }
  },
  del: (k: string) => {
    try {
      localStorage.removeItem(k);
    } catch {
      /* private mode */
    }
  },
};
/** Everything saved on this device from the person's numbers; run at sign-out and when the server says "sign in again". */
export function clearDeviceData() {
  for (const k of [
    HINT,
    "pulse-cache",
    "pulse-targets",
    "pulse-session",
    "pulse-pins",
    "pulse-devices",
    "pulse-lock",
  ])
    store.del(k);
}
async function call<T = Record<string, unknown>>(
  method: string,
  path: string,
  body?: unknown,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Pulse": "1" },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError("Connect to continue", 0);
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    if (
      res.status === 401 &&
      current &&
      !path.startsWith("/api/login") &&
      !path.startsWith("/api/pin/verify")
    ) {
      saveOwner(null);
      clearDeviceData();
      if (typeof window !== "undefined") window.dispatchEvent(new Event("pulse:signed-out"));
    }
    throw new ApiError(String(data["error"] || "Something went wrong"), res.status, data);
  }
  return data as T;
}
/** The server's database is over its plan limit or not reachable (answers 503 with code db_quota / db_down). Signed-in numbers stay as they were, marked Paused. */
export const dbPaused = (e: unknown) =>
  e instanceof ApiError && e.status === 503 && ["db_quota", "db_down"].includes(String(e.data["code"]));
/** One honest line for a failed load; never the server's raw text. */
export const loadErrorText = (e: unknown) =>
  e instanceof ApiError && e.status === 503 && e.data["code"] === "db_quota"
    ? "Numbers paused: database limit reached"
    : e instanceof ApiError && e.status === 503 && e.data["code"] === "db_down"
      ? "Numbers paused: database not reachable"
      : e instanceof Error
        ? e.message
        : "Please try again.";
/** GET a JSON answer from the STL server (same address, session cookie). Throws ApiError. */
export const apiGet = <T>(path: string) => call<T>("GET", path);
export function getSavedOwner(): Owner | null {
  return current;
}
export function saveOwner(owner: Owner | null) {
  current = owner;
  if (owner) store.set(HINT, JSON.stringify({ name: owner.name, view: owner.view }));
  else {
    store.del(HINT);
    deviceList = [];
  }
}
export function simplePin(pin: string) {
  return (
    /^(\d)\1{5}$/.test(pin) ||
    "01234567890123456789".includes(pin) ||
    "98765432109876543210".includes(pin)
  );
}
export function validateNewPin(pin: string, others: string[] = []) {
  return /^\d{6}$/.test(pin) && !simplePin(pin) && !others.includes(pin);
}
export const withinTenMinutes = (signedAt: number, now = Date.now()) => now - signedAt < 600_000;
export function coverStatus(days: number) {
  return days < 7 ? "red" : days < 10 ? "amber" : "green";
}
const VIEW: Record<string, Owner["view"]> = { ecom: "ecommerce", owner: "business" };
function toOwner(user: { name: string; role: string }, via: string, signedAt: number): Owner {
  const view = VIEW[user.role];
  if (!view || (user.name !== "Basit" && user.name !== "Ahmed"))
    throw new ApiError("This sign-in has no dashboard", 403);
  return { name: user.name, view, signedAt, method: via === "passkey" ? "passkey" : "pin" };
}
export type Device = { id: string; name: string; owner: string; addedAt: number; lastUsed: number };
type ServerDevice = { id: string; device?: string; createdAt: string; lastUsedAt: string | null };
const mapDevices = (list: ServerDevice[] = []): Device[] =>
  list.map((d) => ({
    id: d.id,
    name: d.device || "This device",
    owner: current?.name ?? "",
    addedAt: Date.parse(d.createdAt) || 0,
    lastUsed: Date.parse(d.lastUsedAt ?? d.createdAt) || 0,
  }));
export function devices(): Device[] {
  return deviceList;
}
/** True once Face ID was set up in this browser (only used to decide whether to offer it on "Forgot PIN"). */
export const faceIdHint = () => store.get(FACE_HINT) === "1";
export async function passkeysEnabled(): Promise<boolean> {
  try {
    return Boolean((await call<{ passkeys?: boolean }>("GET", "/api/health")).passkeys);
  } catch {
    return false;
  }
}
export async function login(pin: string): Promise<Owner> {
  if (typeof navigator !== "undefined" && !navigator.onLine)
    throw new ApiError("Connect to sign in", 0);
  const data = await call<{ user: { name: string; role: string } }>("POST", "/api/login", { pin });
  let owner: Owner;
  try {
    owner = toOwner(data.user, "pin", Date.now());
  } catch (e) {
    await logout();
    throw e;
  }
  saveOwner(owner);
  void getMe().catch(() => {});
  return owner;
}
/** Who is signed in? Asks the server. Offline, falls back to the hint so the app can open with cached numbers. */
export async function getMe(): Promise<Owner | null> {
  try {
    const data = await call<{
      user: { name: string; role: string };
      via?: string;
      signedAt?: number | null;
      devices?: ServerDevice[];
    }>("GET", "/api/me");
    const owner = toOwner(data.user, data.via ?? "pin", data.signedAt ?? 0);
    saveOwner(owner);
    deviceList = mapDevices(data.devices);
    // Round 10: the server knows this person has a passkey (set up before the hint existed, or in another browser):
    // from now on this device opens with the Face ID prompt (if it has no key, the prompt fails and the PIN pad opens)
    if (deviceList.length > 0) store.set(FACE_HINT, "1");
    return owner;
  } catch (e) {
    if (e instanceof ApiError && e.status === 0) {
      try {
        const hint = JSON.parse(store.get(HINT) || "null") as {
          name: Owner["name"];
          view: Owner["view"];
        } | null;
        if (hint) {
          current = { ...hint, signedAt: 0, method: "pin" };
          return current;
        }
      } catch {
        /* no usable hint */
      }
      return null;
    }
    saveOwner(null);
    clearDeviceData();
    return null;
  }
}
export async function logout() {
  try {
    await call("POST", "/api/logout");
  } catch {
    /* offline or already signed out: the device is still cleared below */
  }
  saveOwner(null);
  clearDeviceData();
  try {
    sessionStorage.setItem(NO_AUTO, "1");
  } catch {
    /* private mode */
  }
}
const NO_AUTO = "pulse-no-auto-face";
/** True right after the person signed out on purpose: the sign-in must not open the passkey prompt by itself then. */
export function noAutoFace(): boolean {
  try {
    return sessionStorage.getItem(NO_AUTO) === "1";
  } catch {
    return false;
  }
}
export function clearNoAutoFace() {
  try {
    sessionStorage.removeItem(NO_AUTO);
  } catch {
    /* private mode */
  }
}
export async function verifyCurrentPin(pin: string) {
  await call("POST", "/api/pin/verify", { pin });
}
export async function changePin({ oldPin, newPin }: { oldPin?: string; newPin: string }) {
  if (!validateNewPin(newPin)) throw new ApiError("Choose a unique, non-pattern PIN", 400);
  await call("POST", "/api/pin", oldPin ? { oldPin, newPin } : { newPin });
  return { success: true };
}
export const removeDevice = async (id: string) => {
  const data = await call<{ devices?: ServerDevice[] }>(
    "DELETE",
    `/api/passkey?id=${encodeURIComponent(id)}`,
  );
  deviceList = mapDevices(data.devices);
};
export async function passkeyLogin(): Promise<Owner> {
  const { startAuthentication } = await import("@simplewebauthn/browser");
  // the server wraps the options: { options: {...} }
  const { options: optionsJSON } = await call<{
    options: Parameters<typeof startAuthentication>[0]["optionsJSON"];
  }>("POST", "/api/passkey/login/options");
  let response;
  try {
    response = await startAuthentication({ optionsJSON });
  } catch (e) {
    throw new ApiError(biometricError(e instanceof Error ? e.name : ""), 0);
  }
  let data: { user: { name: string; role: string } };
  try {
    data = await call<{ user: { name: string; role: string } }>(
      "POST",
      "/api/passkey/login/verify",
      { response },
    );
  } catch (e) {
    // the server does not know this key any more: stop asking for it on this device
    if (e instanceof ApiError && e.status === 401) store.del(FACE_HINT);
    throw e;
  }
  store.set(FACE_HINT, "1");
  const owner = toOwner(data.user, "passkey", Date.now());
  saveOwner(owner);
  void getMe().catch(() => {});
  return owner;
}
export async function passkeyRegister(pin: string | undefined, deviceName: string) {
  if (!current) throw new ApiError("Sign in first", 401);
  const { startRegistration } = await import("@simplewebauthn/browser");
  const { options: optionsJSON } = await call<{
    options: Parameters<typeof startRegistration>[0]["optionsJSON"];
  }>("POST", "/api/passkey/register/options", pin ? { pin } : {});
  let response;
  try {
    response = await startRegistration({ optionsJSON });
  } catch (e) {
    throw new ApiError(biometricError(e instanceof Error ? e.name : ""), 0);
  }
  const data = await call<{ devices?: ServerDevice[] }>("POST", "/api/passkey/register/verify", {
    response,
    device: deviceName,
  });
  deviceList = mapDevices(data.devices);
  store.set(FACE_HINT, "1");
  return deviceList;
}
export type ReportPreview = {
  id: string;
  name: string;
  day: string;
  sample: boolean;
  savedAt: string;
  note: string;
  columns: { key: string; label: string; type: string }[];
  rows: Record<string, unknown>[];
  totals: boolean;
};
export const reportPreview = (id: string) =>
  apiGet<ReportPreview>(`/api/ecom/report?id=${encodeURIComponent(id)}&format=json`);
/** The server's own Excel (portal colours, "Saved from Salitex Pulse" stamp): real data, built where the numbers live. */
export async function downloadServerReport(id: string) {
  let res: Response;
  try {
    res = await fetch(`/api/ecom/report?id=${encodeURIComponent(id)}`, {
      credentials: "same-origin",
      headers: { "X-Pulse": "1" },
    });
  } catch {
    throw new ApiError("Connect to download", 0);
  }
  if (!res.ok) throw new ApiError("Could not download report", res.status);
  const name =
    /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "")?.[1] ??
    `Salitex-${id}.xlsx`;
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export async function downloadReport(id: string) {
  switch (id) {
    case "daily_sales":
    case "platforms":
      return sample["sales-by-channel"].rows;
    case "best_sellers":
    case "doi":
      return sample.bestsellers.rows;
    case "target_vs_actual":
      return sample.board.sales7;
    case "collection_wise":
      return sample["sales-by-collection"].rows;
    case "category_inventory":
      return sample.stock.rows;
    case "marketing_spend":
      return sample["ads-7-days"].perDay;
    case "roi":
      return sample["ads-7-days"].byCampaign;
    case "dispatched_mtd":
      return sample.fulfilment.journey.steps.filter((step) => step.key === "dispatched");
    case "complaints":
      return sample.complaints.latest;
    default:
      throw new Error("Report unavailable");
  }
}

/** SAMPLE 30-day history for one design: sold per day, stock at the end of each day and days of cover. */
export function designHistory(d: { code: string; perDay: number; onHand: number }) {
  let seed = [...d.code].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const last = new Date(`${sample.fulfilment.day}T12:00:00`);
  const units = Array.from({ length: 30 }, () =>
    Math.max(0, Math.round(d.perDay * (0.7 + rand() * 0.6))),
  );
  let onHand = d.onHand;
  const rows = [];
  for (let i = 29; i >= 0; i--) {
    const day = new Date(last);
    day.setDate(last.getDate() - (29 - i));
    rows[i] = {
      day: day.toISOString().slice(0, 10),
      units: units[i],
      onHand,
      cover: d.perDay > 0 ? Math.round((onHand / d.perDay) * 10) / 10 : null,
    };
    onHand += units[i] ?? 0;
  }
  return rows;
}
