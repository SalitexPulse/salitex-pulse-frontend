// Local production test (not shipped): the real production build behind the same headers and the same /api forwarding
// as on Vercel, so sign-in cookies and the security headers can be tested for real.
//   NITRO_PRESET=node-server npx vite build
//   PORT=4173 node .output/server/index.mjs &                    (the portal)
//   node ../Backend/server/dev.js &                           (the STL server, in memory)
//   node scripts/prod-sim.mjs                                    (this: http://127.0.0.1:4174)
import http from "node:http";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { SECURITY_HEADERS } from "./security-headers.mjs";

const PORTAL = { host: "127.0.0.1", port: Number(process.env.PORTAL_PORT || 4173) };
const API = { host: "127.0.0.1", port: Number(process.env.API_PORT || 8787) };
const PORT = Number(process.env.PORT || 4174);
// HSTS only means something over https; a plain-http test must not pin the browser to https
const { "strict-transport-security": _hsts, ...HEADERS } = SECURITY_HEADERS;

http
  .createServer((req, res) => {
    const path = (req.url || "/").split("?")[0] ?? "/";
    const name = path.slice(1);
    if (name === "sw.js" || /^workbox-[\w-]+\.js$/.test(name)) {
      const f = join("dist", name);
      if (existsSync(f)) {
        res.writeHead(200, {
          "Content-Type": "text/javascript",
          "Cache-Control": "no-cache",
          ...HEADERS,
        });
        return res.end(readFileSync(f));
      }
    }
    const target = path.startsWith("/api/") ? API : PORTAL;
    const up = http.request(
      { ...target, path: req.url, method: req.method, headers: req.headers },
      (r) => {
        res.writeHead(r.statusCode || 502, { ...r.headers, ...HEADERS });
        r.pipe(res);
      },
    );
    up.on("error", () => {
      res.writeHead(502, HEADERS);
      res.end("upstream down");
    });
    req.pipe(up);
  })
  .listen(PORT, "127.0.0.1", () => console.log(`production simulator on http://127.0.0.1:${PORT}`));
