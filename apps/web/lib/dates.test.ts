import { describe, expect, it } from "vitest";
import { ageAtDeath, centuryEnd, yearSpan } from "./labels";
import type { DateValue } from "./types";

const date = (year: number, month: number | null = null, day: number | null = null): DateValue => ({
  year,
  month,
  day,
  approximate: false,
  label: "",
});

describe("ageAtDeath", () => {
  it("counts birthdays when both dates are complete", () => {
    expect(ageAtDeath(date(1607, 11, 19), date(1662, 11, 2))).toBe("54 tuổi");
    expect(ageAtDeath(date(1607, 11, 1), date(1662, 11, 2))).toBe("55 tuổi");
  });

  it("says khoảng when only the years are known, and skips the missing year 0", () => {
    expect(ageAtDeath(date(1423), date(1442, 8, 7))).toBe("khoảng 19 tuổi");
    expect(ageAtDeath(date(-10), date(10))).toBe("khoảng 19 tuổi");
    expect(ageAtDeath(null, date(1442))).toBeNull();
  });
});

describe("yearSpan", () => {
  it("names the era once when both years are BCE", () => {
    expect(yearSpan({ ...date(-770), approximate: true }, date(-221))).toBe("kh. 770 – 221 TCN");
    expect(yearSpan(date(-5), date(20))).toBe("5 TCN – 20");
    expect(yearSpan(null, date(1500))).toBe("? – 1500");
  });
});

describe("centuryEnd", () => {
  it("handles both eras", () => {
    expect([15, -8, -1].map(centuryEnd)).toEqual([1500, -701, -1]);
  });
});
