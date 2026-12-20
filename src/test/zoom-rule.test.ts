// The Round 7 rule: every tappable thing that shows data opens its window from its own shape (data-zoom / <Zoomable> / the shared Card).
// Controls are the only exception. This test fails when someone adds a clickable bar, row, slice or chip without it.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const FILES = ["visuals", "ads", "report-ui", "screens", "graphics", "window-trend", "details", "window-kit", "window-visuals", "charts"].map(
  (f) => `src/components/pulse/${f}.tsx`,
);
/** Native elements that are controls, not data: they stay instant. */
const CONTROLS = ["Button", "button.link-btn", "button.inline-link", "button.records-toggle"];

function opening(lines: string[], i: number) {
  let j = i;
  while (j > 0 && !/^\s*<[A-Za-z]/.test(lines[j]!)) j--;
  return lines.slice(j, i + 1).join("\n");
}

describe("zoom rule", () => {
  for (const file of FILES) {
    it(`${file}: every clickable data element is a zoom source`, () => {
      const lines = readFileSync(file, "utf8").replace(/\r\n/g, "\n").split("\n");
      const bad: string[] = [];
      lines.forEach((line, i) => {
        if (!/\bonClick=/.test(line)) return;
        const tag = opening(lines, i);
        const name = /^\s*<([A-Za-z.]+)/.exec(tag)?.[1] ?? "";
        if (/data-no-zoom/.test(tag)) return; // a control: stays instant
        // components decide for themselves (Card sets data-zoom; Button is a control)
        if (/^[A-Z]/.test(name)) return;
        if (CONTROLS.some((c) => c.startsWith("button.") && tag.includes(c.split(".")[1]!))) return;
        if (name === "button" && /className="link-btn"/.test(tag)) return;
        // rows of a deeper layer slide inside the open window (data-inner): no new zoom
        if (!/data-zoom|data-inner/.test(tag)) bad.push(`${file}:${i + 1} <${name}>`);
      });
      expect(bad).toEqual([]);
    });
  }
  it("Card sets data-zoom itself when it is clickable", () => {
    expect(readFileSync("src/components/pulse/visuals.tsx", "utf8")).toMatch(
      /onClick \? \{ "data-zoom": "" \}/,
    );
  });
});
