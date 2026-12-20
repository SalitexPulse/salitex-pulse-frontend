// Neon limit (20 Dec): a database limit is shown as a pause, not as a broken app; screens ask once and rest.
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ApiError, dbPaused, loadErrorText } from "@/data/api";
import { PausedChip } from "@/components/pulse/freshness";
import { pulseQuery, ownerQuery } from "@/data/queries";
import { reportQuery } from "@/data/report";

const quota = new ApiError("Database usage limit reached", 503, { code: "db_quota" });

describe("database limit", () => {
  it("knows a paused database from other errors", () => {
    expect(dbPaused(quota)).toBe(true);
    expect(dbPaused(new ApiError("x", 503, { code: "db_down" }))).toBe(true);
    expect(dbPaused(new ApiError("x", 503, { code: "starting" }))).toBe(false);
    expect(dbPaused(new ApiError("x", 500))).toBe(false);
    expect(dbPaused(new Error("x"))).toBe(false);
  });
  it("says it in plain words, never the raw server text", () => {
    expect(loadErrorText(quota)).toBe("Numbers paused: database limit reached");
    expect(loadErrorText(new ApiError("x", 503, { code: "db_down" }))).toBe("Numbers paused: database not reachable");
    expect(loadErrorText(new Error("boom"))).toBe("boom");
  });
  it("shows an amber Paused chip with the time of the last good load", () => {
    render(<PausedChip at={Date.UTC(2026, 11, 20, 3, 30)} />);
    expect(screen.getByRole("status").textContent).toBe("Paused · last good 08:30");
  });
  it("does not retry a database limit, and rests 15 minutes with no refetch on focus", () => {
    for (const q of [pulseQuery, ownerQuery, reportQuery]) {
      expect(q.staleTime).toBe(900_000);
      expect(q.refetchOnWindowFocus).toBe(false);
      const retry = q.retry as (n: number, e: unknown) => boolean;
      expect(retry(0, quota)).toBe(false);
      expect(retry(0, new Error("network"))).toBe(true);
    }
  });
});
