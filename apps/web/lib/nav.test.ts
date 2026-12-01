import { describe, expect, it } from "vitest";
import { isActive, nav } from "./nav";

describe("isActive", () => {
  it("marks the tree section active on a person's tree", () => {
    const tree = nav.find((item) => item.href === "/tree")!;
    expect(isActive("/tree/le-thanh-tong", tree)).toBe(true);
    expect(isActive("/graph", tree)).toBe(false);
  });
});
