import { afterEach, describe, expect, it } from "vitest";
import { formatDay, formatNumber, formatRipeTime, formatShare } from "../src/lib/format";

const originalTz = process.env.TZ;
afterEach(() => {
  process.env.TZ = originalTz;
});

describe("formatNumber", () => {
  it("groups thousands the British way", () => {
    expect(formatNumber(13963264)).toBe("13,963,264");
    expect(formatNumber(0)).toBe("0");
    expect(formatNumber(569)).toBe("569");
  });
});

describe("formatShare", () => {
  it("shows the count and a percentage", () => {
    expect(formatShare(322, 322)).toBe("322 of 322 (100%)");
    expect(formatShare(161, 322)).toBe("161 of 322 (50%)");
  });

  it("rounds down so that a network missing from one peer never shows 100%", () => {
    expect(formatShare(312, 313)).toBe("312 of 313 (99.6%)");
    expect(formatShare(999, 1000)).toBe("999 of 1,000 (99.9%)");
    expect(formatShare(9999, 10000)).toBe("9,999 of 10,000 (99.9%)");
  });

  it("does not divide by zero", () => {
    expect(formatShare(0, 0)).toBe("0 of 0");
  });
});

describe("formatRipeTime", () => {
  it("reads RIPEstat times as UTC", () => {
    expect(formatRipeTime("2026-12-14T08:00:00")).toBe("14 December 2026, 08:00 UTC");
    expect(formatRipeTime("2026-12-14T17:12:05.603133")).toBe("14 December 2026, 17:12 UTC");
    expect(formatRipeTime("2000-08-01T00:00:00")).toBe("1 August 2000, 00:00 UTC");
  });

  it("can show the date only", () => {
    expect(formatRipeTime("2026-12-14T08:00:00", false)).toBe("14 December 2026");
    expect(formatDay("2026-12-14")).toBe("14 December 2026");
    expect(formatRipeTime("2026-01-05")).toBe("5 January 2026");
  });

  it("returns text it cannot read unchanged", () => {
    expect(formatRipeTime("yesterday")).toBe("yesterday");
    expect(formatRipeTime("2026-13-01T00:00:00")).toBe("2026-13-01T00:00:00");
    expect(formatRipeTime("")).toBe("");
  });

  it("gives the same text in every time zone", () => {
    for (const tz of ["UTC", "Europe/London", "America/Los_Angeles", "Pacific/Kiritimati", "Asia/Kolkata"]) {
      process.env.TZ = tz;
      expect(formatRipeTime("2026-03-29T00:30:00")).toBe("29 March 2026, 00:30 UTC");
      expect(formatRipeTime("2026-12-31T23:59:00")).toBe("31 December 2026, 23:59 UTC");
    }
  });
});
