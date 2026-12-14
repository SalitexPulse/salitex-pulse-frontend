import { beforeEach, describe, expect, it } from "vitest";
import {
  validateNewPin,
  withinTenMinutes,
  coverStatus,
  getBoard,
  getSales,
  getAds,
  getBestSellers,
  getStock,
  getFulfilment,
  getComplaints,
  getOrders,
  getReports,
  getSettings,
} from "@/data/api";
import { money } from "@/data/queries";
import sample from "@/data/sample.json";
beforeEach(() => localStorage.clear());
describe("PIN rules (what the keypad checks before the server does)", () => {
  it("requires exactly 6 digits", () => {
    expect(validateNewPin("58392")).toBe(false);
    expect(validateNewPin("583927")).toBe(true);
    expect(validateNewPin("5839274")).toBe(false);
  });
  it("rejects simple patterns", () => {
    expect(validateNewPin("111111")).toBe(false);
    expect(validateNewPin("123456")).toBe(false);
  });
  it("rejects a PIN in a given list", () => {
    expect(validateNewPin("583927", ["583927"])).toBe(false);
  });
  it("expires Face ID PIN-reset access at ten minutes", () => {
    expect(withinTenMinutes(1000, 600999)).toBe(true);
    expect(withinTenMinutes(1000, 601000)).toBe(false);
  });
});
describe("Dashboard rules", () => {
  it("marks stock red under 7 days", () => {
    expect(coverStatus(6.9)).toBe("red");
    expect(coverStatus(7)).toBe("amber");
  });
  it("shows null as a dash (the pill says why), never zero", () => {
    expect(money(null)).toBe("–");
    expect(money(0)).toBe("Rs 0");
  });
  it("formats whole rupees as lakh and crore", () => {
    expect(money(906149)).toBe("Rs 9.1 lakh");
    expect(money(36000000)).toBe("Rs 3.6 crore");
  });
  it("filters orders by channel, city and status; Hyderabad returns use their own file", async () => {
    const daraz = await getOrders({ channel: "daraz" });
    expect(daraz.rows.length).toBeGreaterThan(0);
    expect(daraz.rows.every((r) => r.channel === "daraz")).toBe(true);
    expect(daraz.total).toBe(daraz.rows.length);
    const hyd = await getOrders({ city: "Hyderabad", status: "returned" });
    expect(hyd).toEqual(sample["orders-hyderabad"]);
    const both = await getOrders({ channel: "website", city: "Karachi" });
    expect(both.rows.every((r) => r.channel === "website" && r.city === "Karachi")).toBe(true);
    expect((await getOrders({ q: "zzzz-nothing" })).rows).toHaveLength(0);
  });
  it("keeps supplied endpoint responses unchanged", async () => {
    expect(await getBoard()).toEqual(sample.board);
    expect(await getSales("channel")).toEqual(sample["sales-by-channel"]);
    expect(await getSales("city")).toEqual(sample["sales-by-city"]);
    expect(await getSales("hour")).toEqual(sample["sales-by-hour"]);
    expect(await getSales("collection")).toEqual(sample["sales-by-collection"]);
    expect(await getAds()).toEqual(sample["ads-7-days"]);
    expect(await getBestSellers()).toEqual(sample.bestsellers);
    expect(await getStock()).toEqual(sample.stock);
    expect(await getFulfilment()).toEqual(sample.fulfilment);
    expect(await getComplaints()).toEqual(sample.complaints);
    expect(await getOrders()).toEqual(sample["orders-all"]);
    expect(await getReports()).toEqual(sample.reports);
    expect(await getSettings()).toEqual(sample.settings);
  });
});
