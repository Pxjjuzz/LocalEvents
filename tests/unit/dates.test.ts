import { describe, expect, it } from "vitest";
import {
  addDays,
  currentWeekend,
  endOfMonth,
  formatDate,
  formatDateRange,
  formatPrice,
  formatRupees,
  isEventPast,
  isValidDateString,
  startOfMonth,
} from "@led/shared";

describe("date helpers", () => {
  it("accepts only real ISO dates", () => {
    expect(isValidDateString("2026-12-07")).toBe(true);
    expect(isValidDateString("2026-02-30")).toBe(false);
    expect(isValidDateString("07-12-2026")).toBe(false);
    expect(isValidDateString("2026-1-7")).toBe(false);
  });

  it("adds days across a month boundary in UTC", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2027-03-01", -1)).toBe("2027-02-28");
  });

  it("clamps month boundaries", () => {
    expect(startOfMonth("2028-02-17")).toBe("2028-02-01");
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
    expect(endOfMonth("2027-02-10")).toBe("2027-02-28");
  });

  it("finds the weekend that contains the given day", () => {
    // 2026-12-07 is a Monday, so the coming weekend is 12-13 December.
    expect(currentWeekend("2026-12-07")).toEqual({ from: "2026-12-12", to: "2026-12-13" });
    // A Saturday maps to itself and the following Sunday.
    expect(currentWeekend("2026-12-12")).toEqual({ from: "2026-12-12", to: "2026-12-13" });
    // A Sunday maps back to the Saturday it belongs to.
    expect(currentWeekend("2026-12-13")).toEqual({ from: "2026-12-12", to: "2026-12-13" });
  });

  it("treats the end date as the last day an event is on", () => {
    expect(isEventPast("2026-12-10", "2026-12-13", "2026-12-13")).toBe(false);
    expect(isEventPast("2026-12-10", "2026-12-13", "2026-12-14")).toBe(true);
    expect(isEventPast("2026-12-10", null, "2026-12-11")).toBe(true);
  });

  it("formats single days and date spans", () => {
    expect(formatDateRange("2027-01-26", null)).toBe("26 Jan 2027");
    expect(formatDateRange("2027-01-26", "2027-01-26")).toBe("26 Jan 2027");
    expect(formatDateRange("2026-12-11", "2026-12-13")).toBe("11–13 Dec 2026");
    expect(formatDateRange("2026-12-30", "2027-01-02")).toBe("30 Dec 2026 – 2 Jan 2027");
  });

  it("formats dates without shifting the day in another timezone", () => {
    expect(formatDate("2027-01-01")).toBe("1 Jan 2027");
  });
});

describe("price helpers", () => {
  it("keeps unknown prices unknown instead of calling them free", () => {
    expect(formatPrice(null, null)).toBe("Price not published");
    expect(formatRupees(null)).toBeNull();
    expect(formatRupees(undefined)).toBeNull();
  });

  it("distinguishes free entry from a paid range", () => {
    expect(formatPrice(0, 0)).toBe("Free entry");
    expect(formatPrice(0, null)).toBe("Free entry");
    expect(formatPrice(50_000, null)).toBe("₹500");
    expect(formatPrice(50_000, 150_000)).toBe("₹500–₹1,500");
    expect(formatPrice(150_000, 50_000)).toBe("₹500–₹1,500");
  });
});
