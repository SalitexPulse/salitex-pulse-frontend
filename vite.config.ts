// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  vite: {
    // dev only: the portal talks to the STL server on the same address (cookies, no CORS).
    // Start the server with `npm run dev:api` in ../Backend (port 8787) or `npm run dev:api:neon`.
    server: { proxy: { "/api": { target: process.env["PULSE_API"] ?? "http://127.0.0.1:8787" } } },
    plugins: [
      VitePWA({
        strategies: "generateSW",
        filename: "sw.js",
        registerType: "autoUpdate",
        injectRegister: null,
        manifest: false,
        devOptions: { enabled: false },
        includeAssets: [
          "favicon.svg",
          "favicon-32.png",
          "apple-touch-icon.png",
          "salitex-logo.svg",
          "icon-192.png",
          "icon-512.png",
          "icon-maskable-512.png",
          "manifest.webmanifest",
        ],
        workbox: {
          globPatterns: ["**/*.{js,css,woff,woff2,png,svg}"],
          maximumFileSizeToCacheInBytes: 5_000_000,
          // The deployed build lists files as "client/assets/…" but serves them from "/assets/…":
          // 87 of 91 precache URLs were 404, so the worker never installed and offline never worked.
          modifyURLPrefix: { "client/": "" },
          navigateFallback: null,
          skipWaiting: true,
          clientsClaim: true,
          runtimeCaching: [
            {
              urlPattern: ({ request, url }) =>
                url.origin === self.location.origin &&
                !url.pathname.startsWith("/~oauth") &&
                (request.mode === "navigate" ||
                  /^\/(ads|bestsellers|stock|fulfilment|complaints|reports|settings|fabric|finished|process|outlets)?$/.test(
                    url.pathname,
                  )),
              handler: "NetworkFirst",
              options: { cacheName: "pulse-pages", networkTimeoutSeconds: 3 },
            },
            {
              urlPattern: ({ url }) =>
                url.origin === self.location.origin &&
                (url.pathname === "/salitex-logo.svg" || url.pathname.startsWith("/icon-")),
              handler: "CacheFirst",
              options: { cacheName: "pulse-brand", expiration: { maxEntries: 20 } },
            },
            {
              urlPattern: ({ url }) =>
                url.origin === self.location.origin &&
                /\/assets\/.*-[a-zA-Z0-9_-]{8,}\.(js|css|woff2?)$/.test(url.pathname),
              handler: "CacheFirst",
              options: { cacheName: "pulse-assets" },
            },
          ],
        },
      }),
    ],
  },
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});
