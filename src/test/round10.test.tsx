// Round 10 (20 Dec 2026): the seven fixes from the live check.
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { funnelSteps, monthGrid, treeLines, wrapName } from "@/components/pulse/charts";
import { Records } from "@/components/pulse/window-visuals";

const src = (f: string) => readFileSync(`src/components/pulse/${f}`, "utf8");

describe("1 · 'all days' opens the list, not today", () => {
  it("the link opens r-days with no row", () => {
    expect(src("report-ui.tsx")).toMatch(/className="link-btn" onClick=\{\(\) => open\("r-days"\)\}/);
    expect(src("report-ui.tsx")).not.toContain('open("r-days", lastDate)');
  });
});

describe("2 · a device with a passkey never opens on the bare keypad", () => {
  const auth = src("auth.tsx");
  it("after signing out the big button comes first", () => {
    expect(auth).toContain('else if (skip) setMode("tap")');
    expect(auth).toContain('api.noAutoFace() ? "tap" : "face"');
  });
  it("the server's device list sets the hint on this device", () => {
    expect(readFileSync("src/data/api.ts", "utf8")).toMatch(
      /deviceList\.length > 0\) store\.set\(FACE_HINT, "1"\)/,
    );
  });
});

describe("3 · treemap", () => {
  it("a big block holds name, pieces and collection; a small one only pieces", () => {
    const big = treeLines({ w: 160, h: 90 }, "Nora Vol 2 Festive Suit", "10 pieces", "Festive");
    expect(big.map((l) => l.kind)).toEqual(["name", "name", "value", "sub"]);
    expect(big.find((l) => l.kind === "value")?.text).toBe("10 pieces");
    const small = treeLines({ w: 80, h: 24 }, "Nora Vol 2", "3 pieces", "Festive");
    expect(small.map((l) => l.kind)).toEqual(["value"]);
    expect(treeLines({ w: 20, h: 20 }, "x", "1 piece", "y")).toEqual([]);
  });
  it("names are cut to 2 lines with a dot dot dot", () => {
    const lines = wrapName("Embroidered Unstitched Chiffon Festive Suit Collection", 14, 2);
    expect(lines.length).toBe(2);
    expect(lines[1]!.endsWith("…")).toBe(true);
    expect(lines.every((l) => l.length <= 14)).toBe(true);
  });
  it("pieces are not shown as money", () => {
    const tree = src("charts.tsx");
    expect(tree).toContain('unit === "pieces"');
    expect(src("screens.tsx")).toContain('unit="pieces"');
  });
});

describe("4/7 · day windows open from every chart", () => {
  it("the channel chart, the sales line, the channel window bars and the mini bars open a day", () => {
    const ui = src("report-ui.tsx");
    expect(ui).toContain("onPickDay={(d) => open(\"r-days\", d)}");
    expect(ui).toContain('open("r-days", day, `r-channels:${platform}`)');
    expect(ui).toContain("onPick={(d) => open(\"r-days\", d)}");
  });
  it("a tap inside an open window never starts a new zoom frame", () => {
    expect(readFileSync("src/components/pulse/zoom.tsx", "utf8")).toContain('t.closest(".zoom-window")');
  });
  it("the day window lists all four channels", () => {
    const ui = src("report-ui.tsx");
    for (const name of ["Online", "Sanaullah", "Daraz", "LAAM"]) expect(ui).toContain(`name: "${name}"`);
  });
});

describe("5 · the fold button", () => {
  it("is one button with a chevron and aria-expanded", () => {
    const html = renderToStaticMarkup(
      <Records title="Days" count={2}>
        <table />
      </Records>,
    );
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain("records-chev");
    expect(html).not.toContain("<details");
  });
});

describe("6 · lock-screen keys", () => {
  it("vibrate a little and light up", () => {
    expect(src("auth.tsx")).toContain("navigator.vibrate?.(8)");
    const css = readFileSync("src/styles.css", "utf8");
    expect(css).toContain("@keyframes pin-pop");
    expect(css).toContain("transition-duration: 0.04s");
  });
});

describe("7c · funnel", () => {
  const steps = (n: number[]) => ({
    orders: n[0]!,
    steps: [
      { key: "packed", label: "Packed", count: n[1]! },
      { key: "dispatched", label: "Dispatched", count: n[2]! },
      { key: "delivered", label: "Delivered", count: n[3]! },
    ],
  });
  it("steps with the same count become one step", () => {
    const f = funnelSteps(steps([7334, 6317, 6317, 4279]));
    expect(f.map((s) => s.value)).toEqual([7334, 6317, 4279]);
    expect(f[1]!.label).toBe("Packed · Dispatched");
  });
  it("returned comes after on the way in the journey card", () => {
    expect(src("visuals.tsx")).toContain('["packed", "dispatched", "delivered", "on_the_way", "returned"]');
  });
});

describe("7e · month calendar", () => {
  it("December 2026 starts on a Tuesday and has 31 days", () => {
    const weeks = monthGrid(2026, 12);
    expect(weeks[0]!.indexOf(1)).toBe(1);
    expect(weeks.flat().filter((d) => d != null).length).toBe(31);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
  });
  it("February 2027 starts on a Monday and has 28 days in four rows", () => {
    const weeks = monthGrid(2027, 2);
    expect(weeks[0]![0]).toBe(1);
    expect(weeks.flat().filter((d) => d != null).length).toBe(28);
    expect(weeks.length).toBe(4);
  });
  it("a leap February has 29 days", () => {
    expect(monthGrid(2028, 2).flat().filter((d) => d != null).length).toBe(29);
  });
});
