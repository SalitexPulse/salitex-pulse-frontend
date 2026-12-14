import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanEcomSettings, coverState, getBestSellers } from "@/data/api";
import { lowCover } from "@/data/queries";
import sample from "@/data/sample.json";

type Call = { method: string; path: string; body: unknown };
let calls: Call[] = [];
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
/** A tiny fake server that keeps the targets in memory, like PUT/GET /api/ecom/settings. */
function fakeServer(
  start: Record<string, unknown> = {},
  opts: { failPut?: string; offline?: boolean } = {},
) {
  let stored = { ...sample.settings.settings, ...start };
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string, init: RequestInit = {}) => {
      if (opts.offline) throw new TypeError("Failed to fetch");
      const method = String(init.method ?? "GET");
      const body = init.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, path: String(path), body });
      if (method === "PUT") {
        if (opts.failPut) return reply(400, { error: opts.failPut });
        stored = { ...stored, ...body };
        return reply(200, { settings: stored });
      }
      return reply(200, { settings: stored });
    }),
  );
  return { get: () => stored };
}
/** every test gets a fresh copy of the data layer (it remembers the last targets in memory) */
const fresh = async () => {
  vi.resetModules();
  return import("@/data/api");
};
beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal("navigator", { ...navigator, onLine: true });
});
afterEach(() => vi.unstubAllGlobals());

describe("Basit's targets live on the server", () => {
  it("start as the server's values", async () => {
    fakeServer({ coverRedDays: 9 });
    const api = await fresh();
    const s = (await api.getSettings()).settings;
    expect(s.coverRedDays).toBe(9);
    expect(s.dailySalesTarget).toBe(sample.settings.settings.dailySalesTarget);
    expect(calls[0]).toMatchObject({ method: "GET", path: "/api/ecom/settings" });
  });
  it("saving sends the full set to the server, and the next load shows it", async () => {
    const server = fakeServer();
    const api = await fresh();
    await api.getSettings();
    const r = await api.saveEcomSettings({ coverRedDays: 12, adCostTargetPct: 8 });
    expect([r.settings.coverRedDays, r.settings.adCostTargetPct]).toEqual([12, 8]);
    const put = calls.find((c) => c.method === "PUT")!;
    expect(put.path).toBe("/api/ecom/settings");
    expect((put.body as { coverRedDays: number }).coverRedDays).toBe(12);
    expect(server.get().coverRedDays).toBe(12);
    const again = (await api.getSettings()).settings;
    expect([again.coverRedDays, again.adCostTargetPct]).toEqual([12, 8]);
    expect(localStorage.getItem("pulse-ecom-settings")).toBeNull();
  });
  it("refuses numbers outside the limits before asking the server", async () => {
    fakeServer();
    const api = await fresh();
    const cur = api.ecomSettings();
    expect(cleanEcomSettings({ coverRedDays: 0 }, cur)).toHaveProperty("error");
    expect(cleanEcomSettings({ coverRedDays: 91 }, cur)).toHaveProperty("error");
    expect(cleanEcomSettings({ deliveryPromiseDays: 31 }, cur)).toHaveProperty("error");
    expect(cleanEcomSettings({ adCostTargetPct: 101 }, cur)).toHaveProperty("error");
    expect(cleanEcomSettings({ monthlySalesTarget: 999_999 }, cur)).toHaveProperty("error");
    expect(cleanEcomSettings({ monthlySalesTarget: 2_000_000_000 }, cur)).toHaveProperty("error");
    expect(cleanEcomSettings({ monthlySalesTarget: 60_000_000 }, cur)).toEqual({
      value: expect.objectContaining({ monthlySalesTarget: 60_000_000 }),
    });
    expect(cleanEcomSettings({ quietStart: "9pm" }, cur)).toHaveProperty("error");
    await expect(api.saveEcomSettings({ coverRedDays: 0 })).rejects.toThrow();
    expect(calls.filter((c) => c.method === "PUT")).toHaveLength(0);
  });
  it("a refused save keeps the old numbers", async () => {
    fakeServer({}, { failPut: "Only Basit can change these targets" });
    const api = await fresh();
    await api.getSettings();
    await expect(api.saveEcomSettings({ coverRedDays: 12 })).rejects.toThrow("Only Basit");
    expect(api.ecomSettings().coverRedDays).toBe(sample.settings.settings.coverRedDays);
  });
  it("amber is never below red", async () => {
    fakeServer();
    const api = await fresh();
    const r = cleanEcomSettings({ coverRedDays: 30 }, api.ecomSettings());
    expect("value" in r && r.value.coverAmberDays).toBeGreaterThanOrEqual(30);
  });
});

describe("targets saved in the browser by the first demo move to the server once", () => {
  it("sends only what differs, then forgets the browser copy, and never again", async () => {
    fakeServer();
    localStorage.setItem(
      "pulse-ecom-settings",
      JSON.stringify({ coverRedDays: 15, adCostTargetPct: 10 }),
    );
    const api = await fresh();
    await api.getSettings();
    await vi.waitFor(() => expect(localStorage.getItem("pulse-ecom-settings")).toBeNull());
    const puts = calls.filter((c) => c.method === "PUT");
    expect(puts).toHaveLength(1);
    const sent = puts[0]!.body as {
      coverRedDays: number;
      coverAmberDays: number;
      adCostTargetPct: number;
    };
    expect(sent.coverRedDays).toBe(15);
    expect(sent.coverAmberDays).toBeGreaterThanOrEqual(15); // the amber limit moved with it, or the server would refuse
    expect(sent.adCostTargetPct).toBe(sample.settings.settings.adCostTargetPct);
    await api.getSettings();
    expect(calls.filter((c) => c.method === "PUT")).toHaveLength(1);
  });
});

describe("offline", () => {
  it("shows the last targets that were loaded, read only", async () => {
    fakeServer({ coverRedDays: 11 });
    const api = await fresh();
    await api.getSettings();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    const s = (await api.getSettings()).settings;
    expect(s.coverRedDays).toBe(11);
  });
  it("saving is refused while there is no connection", async () => {
    fakeServer();
    const api = await fresh();
    vi.stubGlobal("navigator", { ...navigator, onLine: false });
    await expect(api.saveEcomSettings({ coverRedDays: 12 })).rejects.toThrow("Connect to save");
    expect(calls).toHaveLength(0);
  });
  it("the saved copy is wiped at sign-out", async () => {
    fakeServer({ coverRedDays: 11 });
    const api = await fresh();
    await api.getSettings();
    expect(localStorage.getItem("pulse-targets")).not.toBeNull();
    api.clearDeviceData();
    expect(localStorage.getItem("pulse-targets")).toBeNull();
  });
});

describe("the low-stock limit drives the colours and the count", () => {
  it("red under the limit, amber under the amber limit, green above", () => {
    expect(coverState(6.9, 7, 10)).toBe("red");
    expect(coverState(7, 7, 10)).toBe("amber");
    expect(coverState(10, 7, 10)).toBe("green");
    expect(coverState(null, 7, 10)).toBe("none");
  });
  it("raising the limit counts more best-sellers as low", async () => {
    const rows = (await getBestSellers()).rows;
    const atSeven = lowCover(rows, 7);
    expect(atSeven).toBe(sample.bestsellers.low);
    expect(lowCover(rows, 30)).toBeGreaterThan(atSeven);
    expect(lowCover(rows, 1)).toBe(0);
  });
});
