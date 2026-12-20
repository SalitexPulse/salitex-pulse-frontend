// Round 8: short phone tags, the shared donut + legend, and the passkey options the server wraps.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { NotLivePill } from "@/components/pulse/not-live";
import { ShareSplit } from "@/components/pulse/window-kit";
import { shortSource } from "@/lib/pulse/not-live";
import { readFileSync } from "node:fs";

describe("R8 short source tags", () => {
  it("keeps one word per source", () => {
    expect(shortSource("Meta Ads")).toBe("Meta");
    expect(shortSource("G-Tech")).toBe("G-Tech");
    expect(shortSource("PostEx")).toBe("PostEx");
    expect(shortSource("Shopify Reports")).toBe("Shopify");
    expect(shortSource("Meta Ads + G-Tech")).toBe("Meta + G-Tech");
  });
  it("the pill carries both texts and the full one as tooltip", () => {
    const html = renderToStaticMarkup(
      <NotLivePill source={{ status: "not_live", source: "Meta Ads" }} />,
    );
    expect(html).toContain("Not live · Meta Ads");
    expect(html).toContain('class="nl-short"');
    expect(html).toContain('title="Not live · Meta Ads"');
  });
});

describe("R3 donut and legend", () => {
  const rows = [
    { key: "website", net: 600 },
    { key: "daraz", net: 300 },
    { key: "laam", net: 100 },
  ];
  it("lists every part with its share", () => {
    const html = renderToStaticMarkup(
      <ShareSplit rows={rows} valueKey="net" format={(n) => `${n} L`} />,
    );
    expect(html).toContain("60%");
    expect(html).toContain("30%");
    expect(html).toContain("10%");
  });
  it("shows nothing when there is nothing to share", () => {
    expect(
      renderToStaticMarkup(
        <ShareSplit rows={[{ key: "a", net: 0 }]} valueKey="net" format={String} />,
      ),
    ).toBe("");
  });
});

describe("R1 passkey options", () => {
  it("unwraps the server's { options } before the browser sees it (the TypeError was the wrapper)", () => {
    const src = readFileSync("src/data/api.ts", "utf8");
    expect(src).toMatch(/const \{ options: optionsJSON \} = await call</g);
    expect((src.match(/const \{ options: optionsJSON \}/g) ?? []).length).toBe(2);
  });
});
