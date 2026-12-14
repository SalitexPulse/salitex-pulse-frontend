import { describe, expect, it } from "vitest";
import sample from "@/data/sample.json";

describe("draft stock (SAMPLE until Shopify feeds it)", () => {
  const d = sample.stock.draft;
  it("has a total that covers its top rows, biggest first", () => {
    expect(d.pieces).toBeGreaterThan(0);
    const top = d.top.reduce((t, x) => t + x.pieces, 0);
    expect(top).toBeLessThanOrEqual(d.pieces);
    expect(d.top.map((x) => x.value)).toEqual([...d.top.map((x) => x.value)].sort((a, b) => b - a));
  });
  it("raises one alert, and the low-cover alerts name the days left", () => {
    const rules = sample.alerts.alerts.map((a) => a.rule);
    expect(rules.filter((r) => r === "ecom_draft")).toHaveLength(1);
    expect(
      sample.alerts.alerts
        .filter((a) => a.rule === "ecom_cover")
        .every((a) => /days of stock left|sold out while selling/.test(a.title)),
    ).toBe(true);
  });
});
