// Local stand-in for the STL server, so the portal can be opened on a machine without the backend.
// It answers the same paths and shapes the app already uses, from the bundled sample files.
//   node scripts/mock-api.mjs            → http://127.0.0.1:8787 (the address vite.config.ts proxies to)
// Nothing here is used by a build: it is a development tool only.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const sample = JSON.parse(readFileSync(`${root}src/data/sample.json`, "utf8"));
const report = JSON.parse(readFileSync(`${root}src/test/fixtures/sample-report.json`, "utf8"));

const PORT = Number(process.env.MOCK_PORT || 8787);
/** PIN → the person the real server would answer with. */
const PEOPLE = {
  "258080": { name: "Basit", role: "ecom" },
  "258081": { name: "Ahmed", role: "owner" },
};

/** sessionId → { user, signedAt } */
const sessions = new Map();
let nextOrder = 0;

const json = (res, status, body, headers = {}) => {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(text),
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(text);
};
const readBody = (req) =>
  new Promise((resolve) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
  });
const cookie = (req, name) => {
  const all = String(req.headers.cookie ?? "");
  const hit = all.split(";").map((c) => c.trim().split("="));
  const pair = hit.find(([k]) => k === name);
  return pair?.[1] ?? null;
};
const session = (req) => sessions.get(cookie(req, "pulse_session") ?? "") ?? null;
const requirePerson = (req, res) => {
  const s = session(req);
  if (!s) {
    json(res, 401, { error: "Sign in" });
    return null;
  }
  return s;
};

const ROUTES = {
  /** Basit's dashboard; everything he sees comes from these. */
  ecom: (url) => {
    const by = url.searchParams.get("by") ?? "channel";
    switch (url.pathname) {
      case "/api/ecom/board":
        return sample.board;
      case "/api/ecom/sales":
        return sample[`sales-by-${by}`] ?? sample["sales-by-channel"];
      case "/api/ecom/ads":
        return sample["ads-7-days"];
      case "/api/ecom/bestsellers":
        return sample.bestsellers;
      case "/api/ecom/stock":
        return sample.stock;
      case "/api/ecom/fulfilment":
        return sample.fulfilment;
      case "/api/ecom/complaints":
        return sample.complaints;
      case "/api/ecom/orders":
        return sample["orders-all"];
      case "/api/ecom/reports":
        return sample.reports;
      case "/api/ecom/settings":
        return { settings: sample.settings.settings };
      case "/api/ecom/design":
        return url.searchParams.get("code") === "SLX-2231" ? sample["design-SLX-2231"] : null;
      case "/api/ecom/daily-report":
        return { ...report, loadedAt: new Date().toISOString(), days: report.daily.map((d) => d.date) };
      default:
        return undefined;
    }
  },
};

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", `http://${req.headers.host ?? "127.0.0.1"}`);
  const path = url.pathname.replace(/\/$/, "") || "/";
  const method = req.method ?? "GET";
  const body = method === "POST" || method === "PUT" ? await readBody(req) : {};

  // ── sign-in ──
  if (path === "/api/login" && method === "POST") {
    const pin = String(body.pin ?? "");
    const person = PEOPLE[pin];
    if (!person) return json(res, 401, { error: "That PIN is not right" });
    const id = `s${++nextOrder}`;
    sessions.set(id, { user: person, signedAt: Date.now() });
    return json(
      res,
      200,
      { user: person },
      { "Set-Cookie": `pulse_session=${id}; Path=/; HttpOnly; SameSite=Lax` },
    );
  }
  if (path === "/api/logout") {
    const id = cookie(req, "pulse_session");
    if (id) sessions.delete(id);
    return json(res, 200, { ok: true }, { "Set-Cookie": "pulse_session=; Path=/; Max-Age=0" });
  }
  if (path === "/api/me") {
    const s = session(req);
    if (!s) return json(res, 401, { error: "Sign in" });
    return json(res, 200, {
      user: s.user,
      via: "pin",
      signedAt: s.signedAt,
      devices: [],
    });
  }
  if (path === "/api/health") return json(res, 200, { ok: true, passkeys: false });
  if (path === "/api/pin/verify") {
    const s = requirePerson(req, res);
    if (!s) return;
    if (String(body.pin ?? "") !== "258080") return json(res, 401, { error: "That PIN is not right" });
    return json(res, 200, { ok: true });
  }

  // ── the portal's own screens (Basit's numbers) ──
  if (path.startsWith("/api/ecom/")) {
    const s = requirePerson(req, res);
    if (!s) return;
    if (path === "/api/ecom/settings" && method === "PUT")
      return json(res, 200, { settings: { ...sample.settings.settings, ...body } });
    if (path === "/api/ecom/report")
      return json(res, 200, {
        id: url.searchParams.get("id") ?? "report",
        name: "Sample report",
        day: sample.reports.day,
        sample: true,
        savedAt: new Date().toISOString(),
        note: "Sample data",
        columns: [{ key: "day", label: "Day", type: "text" }],
        rows: report.daily,
        totals: true,
      });
    const answer = ROUTES.ecom(url);
    if (answer === undefined) return json(res, 404, { error: "No such path" });
    return json(res, 200, answer);
  }

  // ── Ahmed's view (his file already reads the sample locally; these keep the paths honest) ──
  if (path === "/api/pulse") {
    const s = requirePerson(req, res);
    if (!s) return;
    return json(res, 200, sample["ahmed-pulse"]);
  }
  if (path === "/api/alerts") {
    const s = requirePerson(req, res);
    if (!s) return;
    return json(res, 200, sample["ahmed-alerts"]);
  }
  if (path === "/api/trend") {
    const s = requirePerson(req, res);
    if (!s) return;
    const key = url.searchParams.get("key") ?? "capital_total";
    const hit = sample[`ahmed-trend-${key}`];
    return hit ? json(res, 200, hit) : json(res, 404, { error: "No such trend" });
  }

  json(res, 404, { error: "Not found" });
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Mock STL server on http://127.0.0.1:${PORT}`);
  console.log(`PINs: ${Object.keys(PEOPLE).join(", ")}`);
});
