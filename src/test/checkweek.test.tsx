// Check week: a number that is live but still checked against Rasheed's report shows its value and a small amber tag.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Package } from "lucide-react";
import { CheckingPill, NotLivePill } from "@/components/pulse/not-live";
import { Tile } from "@/components/pulse/window-visuals";
import { checkingTip, isChecking, isNotLive } from "@/lib/pulse/not-live";

const checking = {
  status: "checking" as const,
  source: "Market Places",
  since: "2026-12-19",
  tol: 0.03,
};
const live = { status: "live" as const, source: "Shopify" };

describe("Live · checking", () => {
  it("the pill says Live · checking (Checking on a phone) and when it ends", () => {
    const html = renderToStaticMarkup(<CheckingPill source={checking} />);
    expect(html).toContain("Live · checking");
    expect(html).toContain('class="nl-short"');
    expect(html).toContain(
      "Checked daily against Rasheed&#x27;s report until 25 Dec (within 3% = match)",
    );
  });
  it("a live number has no tag, a not-live one keeps the grey pill", () => {
    expect(renderToStaticMarkup(<CheckingPill source={live} />)).toBe("");
    expect(
      renderToStaticMarkup(<NotLivePill source={{ status: "not_live", source: "G-Tech" }} />),
    ).toContain("Not live");
    expect([
      isChecking(checking),
      isChecking(live),
      isNotLive({ fieldSources: { x: checking } }, "x"),
    ]).toEqual([true, false, false]);
  });
  it("a checking tile shows its number AND the tag; a not-live tile still shows a dash", () => {
    const t = renderToStaticMarkup(
      <Tile icon={Package} label="Suits" value="322" source={checking} />,
    );
    expect(t).toContain("322");
    expect(t).toContain("checking-chip");
    expect(t).not.toContain("is-muted");
    const d = renderToStaticMarkup(
      <Tile
        icon={Package}
        label="Spend"
        value="Rs 5"
        source={{ status: "not_live", source: "Meta Ads" }}
      />,
    );
    expect(d).toContain("is-muted");
    expect(d).not.toContain("Rs 5");
  });
  it("the tip survives a missing date", () => {
    expect(checkingTip({ status: "checking", source: "x" })).toBe(
      "Checked daily against Rasheed's report (within 3% = match)",
    );
  });
});
