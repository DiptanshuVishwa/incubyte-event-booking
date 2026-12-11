import { describe, it, expect } from "vitest";
import {
  formatPrice,
  formatEventDateTime,
  isEventStarted,
  isEventSoldOut,
} from "../format";

describe("formatPrice", () => {
  it("formats a decimal string as INR currency", () => {
    expect(formatPrice("499.00")).toMatch(/499\.00/);
  });

  it("formats numbers with two decimals", () => {
    expect(formatPrice("1500.5")).toMatch(/1,500\.50/);
  });

  it("returns dash for null/undefined/empty", () => {
    expect(formatPrice(null)).toBe("—");
    expect(formatPrice(undefined)).toBe("—");
    expect(formatPrice("")).toBe("—");
  });

  it("returns dash for NaN", () => {
    expect(formatPrice("not-a-number")).toBe("—");
  });
});

describe("formatEventDateTime", () => {
  const iso = "2099-06-15T18:30:00.000Z";

  it("renders the date in the event's timezone", () => {
    const result = formatEventDateTime(iso, "Asia/Kolkata");
    expect(result).toMatch(/Jun 16, 2099/); // 18:30 UTC = 00:00 IST next day
    expect(result).toMatch(/Asia\/Kolkata/);
  });

  it("handles UTC timezone", () => {
    expect(formatEventDateTime(iso, "UTC")).toMatch(/Jun 15, 2099/);
  });

  it("renders differently for a different timezone", () => {
    const kolkata = formatEventDateTime(iso, "Asia/Kolkata");
    const tokyo = formatEventDateTime(iso, "Asia/Tokyo");
    expect(kolkata).not.toBe(tokyo);
  });

  it("returns dash for missing input", () => {
    expect(formatEventDateTime("", "Asia/Kolkata")).toBe("—");
  });
});

describe("isEventStarted", () => {
  const futureEvent = { dateTime: "2099-01-01T00:00:00.000Z" };
  const pastEvent = { dateTime: "2020-01-01T00:00:00.000Z" };

  it("returns false for future events", () => {
    expect(isEventStarted(futureEvent)).toBe(false);
  });

  it("returns true for past events", () => {
    expect(isEventStarted(pastEvent)).toBe(true);
  });
});

describe("isEventSoldOut", () => {
  it("returns true when seatsAvailable is 0", () => {
    expect(isEventSoldOut({ seatsAvailable: 0 })).toBe(true);
  });

  it("returns false when seats are available", () => {
    expect(isEventSoldOut({ seatsAvailable: 5 })).toBe(false);
  });
});
