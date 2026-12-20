// Round 9: the window kit (Part C) and the sign-in rules (Part B), checked without a browser.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { Package } from "lucide-react";
import {
  AlertCards,
  BarPair,
  Gauge,
  HeatStrip,
  MiniColumns,
  PaceRing,
  Records,
  StackBar,
  Tile,
} from "@/components/pulse/window-visuals";

const dead = { status: "not_live" as const, source: "Meta Ads" };

describe("C · window kit", () => {
  it("a Not-live tile keeps its shape: dash, muted, pill", () => {
    const html = renderToStaticMarkup(
      <Tile icon={Package} label="Spend" value="Rs 5" source={dead} />,
    );
    expect(html).toContain("is-muted");
    expect(html).toContain("–");
    expect(html).not.toContain("Rs 5");
    expect(html).toContain("not-live-chip");
  });
  it("a live tile shows the arrow against its reference", () => {
    const html = renderToStaticMarkup(
      <Tile icon={Package} label="Orders" value="120" delta={12.4} />,
    );
    expect(html).toContain("120");
    expect(html).toContain("12%");
    expect(html).toContain("good");
  });
  it("a falling number is bad, unless low is good", () => {
    expect(renderToStaticMarkup(<Tile icon={Package} label="x" value="1" delta={-5} />)).toContain(
      "bad",
    );
    expect(
      renderToStaticMarkup(<Tile icon={Package} label="x" value="1" delta={-5} lowIsGood />),
    ).toContain("good");
  });
  it("draws gauge, ring, columns, heat strip, stacked bar and bar pair", () => {
    const g = renderToStaticMarkup(
      <Gauge
        value={3}
        max={30}
        bands={[
          { to: 5, color: "red" },
          { to: 30, color: "green" },
        ]}
        center="3d"
      />,
    );
    expect(g).toContain("<path");
    expect(
      renderToStaticMarkup(<PaceRing pct={40} pacePct={60} center="40%" sub="sold" />),
    ).toContain("40%");
    const cols = renderToStaticMarkup(
      <MiniColumns
        rows={[
          { key: "1", label: "1h", value: 3 },
          { key: "2", label: "2h", value: 9 },
        ]}
        format={String}
      />,
    );
    expect(cols).toContain("peak");
    expect(
      renderToStaticMarkup(
        <HeatStrip
          cells={[
            { label: "Mon", value: 1 },
            { label: "Tue", value: 5 },
          ]}
          format={String}
        />,
      ),
    ).toContain("best");
    expect(
      renderToStaticMarkup(
        <StackBar parts={[{ label: "a", value: 1, color: "red" }]} format={String} />,
      ),
    ).toContain("stack-track");
    const pair = renderToStaticMarkup(
      <BarPair
        name="Karachi"
        a={{ label: "Web", value: 10 }}
        b={null}
        bSource={dead}
        format={String}
      />,
    );
    expect(pair).toContain("is-muted");
    expect(pair).toContain("not-live-chip");
  });
  it("tables only live inside the folded records list", () => {
    const html = renderToStaticMarkup(
      <Records title="Rows" count={3}>
        <table />
      </Records>,
    );
    expect(html).toContain("records-toggle");
    expect(html).toContain('aria-expanded="false"');
    expect(html).not.toContain("<table");
  });
  it("alert cards count urgent and watch", () => {
    const html = renderToStaticMarkup(
      <AlertCards
        alerts={[
          { id: 1, severity: "red", title: "A", body: "3 days left", card: "stock" },
          { id: 2, severity: "amber", title: "B", body: "x", card: "ads" },
        ]}
        onOpen={() => {}}
      />,
    );
    expect(html).toContain("Urgent");
    expect(html).toContain("alert-card red");
    expect(html).toContain("data-zoom");
  });
});

describe("B · passkey first", () => {
  const auth = readFileSync("src/components/pulse/auth.tsx", "utf8");
  it("a device with a saved passkey opens the prompt by itself and falls back to the PIN", () => {
    expect(auth).toContain("faceIdHint()");
    expect(auth).toContain("autoFace");
    expect(auth).toMatch(/setMode\(!fromTap && quick && refused \? "tap" : "pin"\)/);
  });
  it("signing out on purpose does not re-open the prompt", () => {
    expect(auth).toContain("noAutoFace()");
    expect(readFileSync("src/data/api.ts", "utf8")).toContain("sessionStorage.setItem(NO_AUTO");
  });
});

describe("A · closing a window", () => {
  it("never resets the page scroll and restores it", () => {
    const hooks = readFileSync("src/components/pulse/hooks.ts", "utf8");
    expect(hooks).toContain("resetScroll: false");
    expect(hooks).toContain("scrollAtOpen");
  });
  it("falls back to the tapped rectangle, not a fade, when the card was re-created", () => {
    expect(readFileSync("src/components/pulse/panel-frame.tsx", "utf8")).toContain("o.sx");
  });
});
