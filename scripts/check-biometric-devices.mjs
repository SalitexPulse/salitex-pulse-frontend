// Pretends to be an iPhone, Mac, Windows laptop, Android phone and Linux box and checks the biometric button wording and icon.
//   node scripts/check-biometric-devices.mjs   (dev portal on :8080)
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const puppeteer = require(
  process.env.PUPPETEER_PATH
    ? `${process.env.PUPPETEER_PATH}/node_modules/puppeteer-core`
    : "puppeteer-core",
);
const BASE = "http://127.0.0.1:8080/";
const browser = await puppeteer.launch({
  executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe",
  headless: "new",
  args: ["--no-sandbox"],
});
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, extra = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  (" + extra + ")" : ""}`);
};
const DEVICES = [
  [
    "iPhone",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1",
    390,
    844,
    true,
    "Face ID",
    "lucide-scan-face",
  ],
  [
    "Mac",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15",
    1440,
    900,
    false,
    "Touch ID",
    "lucide-fingerprint",
  ],
  [
    "Windows",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    1440,
    900,
    false,
    "Windows Hello",
    "lucide-fingerprint",
  ],
  [
    "Android",
    "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36",
    390,
    844,
    true,
    "Fingerprint",
    "lucide-fingerprint",
  ],
  [
    "Linux",
    "Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0",
    1440,
    900,
    false,
    "Biometric sign-in",
    "lucide-fingerprint",
  ],
];
for (const [name, ua, w, h, mobile, label, iconClass] of DEVICES) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setUserAgent(ua);
  await page.setViewport({ width: w, height: h, isMobile: mobile, hasTouch: mobile });
  // a platform authenticator (so the button appears) and a server that says Face ID is switched on
  const cdp = await page.createCDPSession();
  await cdp.send("WebAuthn.enable");
  await cdp.send("WebAuthn.addVirtualAuthenticator", {
    options: {
      protocol: "ctap2",
      transport: "internal",
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
    },
  });
  await page.setRequestInterception(true);
  page.on("request", (req) =>
    req.url().endsWith("/api/health")
      ? req.respond({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ ok: true, version: "x", passkeys: true }),
        })
      : req.continue(),
  );
  await page.goto(BASE, { waitUntil: "networkidle2" });
  await sleep(1500);
  const got = await page.evaluate(() => {
    const b = document.querySelector(".lg-face");
    return b
      ? { text: b.innerText.trim(), icon: b.querySelector("svg")?.getAttribute("class") || "" }
      : null;
  });
  check(
    `${name}: button says "${label}" with the right icon`,
    Boolean(got) && got.text === label && got.icon.includes(iconClass),
    got ? `${got.text} / ${got.icon.split(" ").pop()}` : "no button",
  );
  // forgot sheet and the "open with" prompt wording (the sheet uses the same helper)
  await page.screenshot({
    path: `C:/Users/User/STL/Salitex/Frontend/docs/round5/screens/biometric_${name}.png`,
    clip: { x: 0, y: 0, width: w, height: Math.min(h, 900) },
  });
  await ctx.close();
}
console.log(
  results.every(Boolean)
    ? "RESULT: ALL PASS"
    : `RESULT: ${results.filter((x) => !x).length} FAILED`,
);
await browser.close();
