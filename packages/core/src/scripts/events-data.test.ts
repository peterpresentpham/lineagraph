import { describe, expect, it } from "vitest";
import { eventInput } from "../validation";
import { events } from "./events-data";

describe("events data", () => {
  it("has unique, well-formed slugs", () => {
    const slugs = events.map((e) => e.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("lists a parent before its children and keeps them inside its years", () => {
    const seen = new Map<string, (typeof events)[number]>();
    for (const e of events) {
      if (e.parent) {
        const parent = seen.get(e.parent);
        expect(parent, `${e.slug} -> ${e.parent}`).toBeDefined();
        expect(e.start.year).toBeGreaterThanOrEqual(parent!.start.year);
        expect((e.end ?? e.start).year).toBeLessThanOrEqual(parent!.end!.year);
      }
      seen.set(e.slug, e);
    }
  });

  it("passes the same validation as the admin form", () => {
    for (const e of events) {
      const result = eventInput.safeParse({
        names: [{ name: e.name, isPrimary: true }],
        eventType: e.type,
        summary: e.summary,
        outcome: e.outcome,
        start: e.start,
        end: e.end,
      });
      expect(result.success, e.slug).toBe(true);
    }
  });
});
