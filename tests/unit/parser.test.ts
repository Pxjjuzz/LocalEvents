import { describe, expect, it } from "vitest";
import { parseNaturalLanguage, type CityRef, type StateRef } from "@led/shared";

const cities: CityRef[] = [
  {
    id: 1,
    name: "Bengaluru",
    stateCode: "KA",
    stateName: "Karnataka",
    latitude: 12.9716,
    longitude: 77.5946,
    aliases: ["Bangalore", "BLR"],
  },
  {
    id: 2,
    name: "Mumbai",
    stateCode: "MH",
    stateName: "Maharashtra",
    latitude: 19.076,
    longitude: 72.8777,
    aliases: ["Bombay"],
  },
  {
    id: 3,
    name: "Kochi",
    stateCode: "KL",
    stateName: "Kerala",
    latitude: 9.9312,
    longitude: 76.2673,
    aliases: ["Cochin"],
  },
];

const states: StateRef[] = [
  { code: "KA", name: "Karnataka", type: "state", aliases: ["Karnataka"] },
  { code: "MH", name: "Maharashtra", type: "state", aliases: ["Maharashtra"] },
  { code: "KL", name: "Kerala", type: "state", aliases: ["Kerala"] },
];

const context = { today: "2026-12-07", cities, states, knownTags: ["Hornbill"] };

function parse(input: string) {
  return parseNaturalLanguage(input, context);
}

describe("natural-language parser", () => {
  it("returns nothing for an empty query", () => {
    const result = parse("   ");
    expect(result.recognized).toBe(false);
    expect(result.filters).toEqual({});
    expect(result.chips).toEqual([]);
  });

  it("resolves a city alias to the canonical city without inferring a state filter", () => {
    const result = parse("jazz in bangalore");
    expect(result.filters.cityId).toBe(1);
    // The city already fixes the state; adding a state filter as well would be
    // a second chip that changes nothing.
    expect(result.filters.stateCode).toBeUndefined();
    expect(result.chips.map((chip) => chip.label)).toContain("Bengaluru");
  });

  it("does not emit the same city chip twice", () => {
    const result = parse("bangalore events near bangalore");
    const cityChips = result.chips.filter((chip) => chip.kind === "city");
    expect(cityChips).toHaveLength(1);
  });

  it("reads free entry as a zero price ceiling and excludes unpublished prices", () => {
    const result = parse("free events in bengaluru");
    expect(result.filters.maxPricePaise).toBe(0);
    expect(result.filters.includeUnknownPrice).toBe(false);
  });

  it("reads a rupee budget", () => {
    const result = parse("music under 1500 rupees");
    expect(result.filters.maxPricePaise).toBe(150_000);
  });

  it("reads distance and pins the query to the named city", () => {
    const result = parse("music within 10 km of mumbai");
    expect(result.filters.radiusKm).toBe(10);
    expect(result.filters.cityId).toBe(2);
  });

  it("resolves this weekend relative to today", () => {
    // 2026-12-07 is a Monday; the coming weekend is 12-13 December.
    const result = parse("anything this weekend");
    expect(result.filters.dateFrom).toBe("2026-12-12");
    expect(result.filters.dateTo).toBe("2026-12-13");
    expect(result.chips.some((chip) => chip.kind === "date")).toBe(true);
  });

  it("turns a category into a categorical filter and drops the keyword", () => {
    const result = parse("comedy shows");
    expect(result.filters.categories).toEqual(["Comedy"]);
  });

  it("keeps negation scoped to the excluded category", () => {
    const result = parse("music but not comedy in pune");
    expect(result.filters.categories).toEqual(["Music"]);
    expect(result.filters.excludeCategories).toEqual(["Comedy"]);
  });

  it("surfaces an unresolved category-less negation instead of guessing", () => {
    const result = parse("anything but the boring stuff");
    expect(result.filters.excludeCategories ?? []).toEqual([]);
    expect(result.ambiguities.join(" ")).toMatch(/could not tell what to exclude/i);
  });

  it("keeps unrecognised words only after the stopword filter", () => {
    const result = parse("something about handmade ceramics");
    expect(result.filters.categories ?? []).toEqual([]);
    expect(result.residualKeywords).toContain("ceramics");
    expect(result.residualKeywords).not.toContain("something");
  });

  it("flags walking distance as an approximation", () => {
    const result = parse("gallery within walking distance");
    expect(result.ambiguities.join(" ")).toMatch(/walking/i);
  });

  it("keeps leftover words as a keyword filter instead of dropping them", () => {
    const result = parse("kerala");
    expect(result.recognized).toBe(true);
    const unknown = parse("asdfghjkl");
    expect(unknown.filters.q).toBe("asdfghjkl");
    expect(unknown.filters.categories ?? []).toEqual([]);
  });
});
