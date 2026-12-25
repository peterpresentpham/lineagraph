import { describe, expect, it } from "vitest";
import { makeTimeScale, yearLabel } from "./time-scale";

describe("makeTimeScale", () => {
  it("returns nothing without spans", () => {
    expect(makeTimeScale([])).toBeNull();
  });

  it("rounds a continuous range out to whole ticks", () => {
    const scale = makeTimeScale([{ from: 1601, to: 1738 }])!;
    expect(scale.ticks[0]).toEqual({ year: 1600, at: 0 });
    expect(scale.ticks.at(-1)).toEqual({ year: 1750, at: 100 });
    expect(scale.breaks).toEqual([]);
    expect(scale.position(1675)).toBeCloseTo(50);
  });

  it("folds a long empty stretch and keeps the order of years", () => {
    const scale = makeTimeScale([
      { from: -770, to: -221 },
      { from: 1428, to: 1789 },
    ])!;
    expect(scale.breaks).toHaveLength(1);
    expect(scale.breaks[0]!.years).toBe(1600);
    const at = [-770, -221, 1428, 1789].map(scale.position);
    expect(at).toEqual([...at].sort((a, b) => a - b));
    expect(at[3]! - at[2]!).toBeGreaterThan(20);
  });

  it("gives a single year a range to sit in", () => {
    const scale = makeTimeScale([{ from: 1428, to: 1428 }])!;
    expect(scale.position(1428)).toBeGreaterThanOrEqual(0);
    expect(scale.ticks.length).toBeGreaterThan(1);
  });
});

describe("yearLabel", () => {
  it("writes BCE years and never a year 0", () => {
    expect([-200, 0, 1400].map(yearLabel)).toEqual(["200 TCN", "1", "1400"]);
  });
});
