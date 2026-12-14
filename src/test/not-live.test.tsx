import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NotLivePill, SourcedValue } from "@/components/pulse/not-live";
import { fieldSource, isNotLive, liveStamp, notLiveLabel, shown } from "@/lib/pulse/not-live";

const answer = {
  fieldSources: {
    "tiles.netSales": { status: "live" as const, source: "Shopify", at: "2026-12-12T03:10:00Z" },
    "tiles.adCost": { status: "not_live" as const, source: "Meta Ads", at: null },
    "tiles.orders": { status: "sample" as const, source: "Shopify", at: null },
  },
};

describe("Not live", () => {
  it("reads the server's field sources", () => {
    expect(fieldSource(answer, "tiles.adCost")?.source).toBe("Meta Ads");
    expect(isNotLive(answer, "tiles.adCost")).toBe(true);
    expect(isNotLive(answer, "tiles.netSales")).toBe(false);
    expect(isNotLive({}, "tiles.adCost")).toBe(false);
    expect(isNotLive(undefined, "x")).toBe(false);
    expect(notLiveLabel(answer.fieldSources["tiles.adCost"])).toBe("Not live · Meta Ads");
  });
  it("shows a dash, never 0, for a missing or not-live number", () => {
    expect(shown(null)).toBe("–");
    expect(shown(0)).toBe("0");
    expect(shown(1234567, answer.fieldSources["tiles.netSales"])).toBe("1,234,567");
    expect(shown(1234567, answer.fieldSources["tiles.adCost"])).toBe("–");
    expect(shown("Rs 5", undefined)).toBe("Rs 5");
  });
  it("stamps a live number with its source and the Karachi time", () => {
    expect(liveStamp(answer.fieldSources["tiles.netSales"])).toBe("Shopify · updated 08:10");
    expect(liveStamp(answer.fieldSources["tiles.adCost"])).toBe("");
    expect(liveStamp(undefined)).toBe("");
  });
  it("renders the grey pill only when not live, and live numbers carry no pill", () => {
    expect(
      renderToStaticMarkup(<NotLivePill source={answer.fieldSources["tiles.adCost"]} />),
    ).toContain("Not live · Meta Ads");
    expect(
      renderToStaticMarkup(<NotLivePill source={answer.fieldSources["tiles.netSales"]} />),
    ).toBe("");
    const dead = renderToStaticMarkup(
      <SourcedValue value={999} source={answer.fieldSources["tiles.adCost"]} />,
    );
    expect(dead).toContain("–");
    expect(dead).toContain("Not live · Meta Ads");
    expect(dead).not.toContain("999");
    const live = renderToStaticMarkup(
      <SourcedValue value={999} source={answer.fieldSources["tiles.netSales"]} />,
    );
    expect(live).toContain("999");
    expect(live).not.toContain("Not live");
    expect(
      renderToStaticMarkup(
        <SourcedValue value={999} source={answer.fieldSources["tiles.netSales"]} stamp />,
      ),
    ).toContain("Shopify · updated 08:10");
  });
});

describe("LastUpdated: the daily feed chip shows the last good update from the server", () => {
  it("says Shopify and the time, and a missing time falls back to waiting", async () => {
    const { LastUpdated } = await import("@/components/pulse/freshness");
    const recent = new Date(Date.now() - 2 * 3600e3).toISOString();
    const html = renderToStaticMarkup(<LastUpdated source="Shopify" at={recent} />);
    expect(html).toContain("Shopify · updated");
    expect(html).toContain("fresh-chip live");
    const old = renderToStaticMarkup(
      <LastUpdated
        source="Shopify"
        at={new Date(Date.now() - 80 * 3600e3).toISOString()}
        note="The latest update failed"
      />,
    );
    expect(old).toContain("fresh-chip stale");
    expect(old).toContain('title="The latest update failed"');
    expect(renderToStaticMarkup(<LastUpdated source="Shopify" at={null} />)).toContain(
      "Waiting for first numbers",
    );
    expect(renderToStaticMarkup(<LastUpdated source="Shopify" at={recent} offline />)).toContain(
      "Offline",
    );
  });
});
