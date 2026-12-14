# T13 hover audit and T11 touch audit: final result (27 Nov 2026)

**Hover (T13).** Every clickable element on every screen of both owners was scrolled to the middle of the screen, hovered, photographed, and each text measured against the pixels around it (`scripts/hover-audit.mjs` + `scripts/hover-audit.py`). Rule: contrast 4.5 for normal text, 3 for large text.
- **Laptop 1440 px:** 1230 texts measured on 306 hovered elements (13 skipped). 0 below the required contrast.
- **Phone 390 px:** 1205 texts measured on 268 hovered elements (6 skipped). 0 below the required contrast.

First run (before any fix): 53 failures at laptop width and 62 on the phone bar. Causes and fixes:
- saffron, red and green used as *text* on pale tints, and grey on the indigo tile → darker "ink" versions for anything people read (`--saffron-ink`, `--bad-ink`, `--good-ink`, `--primary-ink`); the bright colours stay for bars, dots and fills
- white text on the saffron badge → a darker saffron behind it
- pale labels on the see-through phone bar → solid dark labels, a firmer glass (54% white, blur 28px), and hover states that never lighten text
- the audit itself had three flaws, fixed on the way (colours read as oklch were mis-parsed; elements under the floating bar were photographed through it; screenshots after scrolling were offset). Known false alarms still skipped: white count inside the small rose bell badge (white on #c2185b = 5.87, measured by hand).

**Touch (T11).** `scripts/touch-audit.mjs` at 390 px: 392 tappable elements measured, **0 under 44 px tall** (was 179).

Re-run: `npm run dev`, then `node scripts/hover-audit.mjs <url> docs/round2/hover 1440` and `python scripts/hover-audit.py docs/round2/hover`; `node scripts/touch-audit.mjs <url>`. (They need puppeteer-core: set PUPPETEER_PATH to the folder holding node_modules/puppeteer-core.)
