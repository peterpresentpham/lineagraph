import { describe, expect, it } from "vitest";
import type { ApiResult } from "./api";
import { findGraphRoot } from "./graph-root";

type Result = ApiResult<{ name: string }>;

// Answers the calls in order, and records the paths asked for.
function fakeGet(...results: Result[]) {
  const paths: string[] = [];
  const get = async (path: string) => {
    paths.push(path);
    return results[paths.length - 1]!;
  };
  return { get, paths };
}

describe("findGraphRoot", () => {
  it("does not try polities after a person load error", async () => {
    const { get, paths } = fakeGet({ status: "error" });
    expect(await findGraphRoot("a", get)).toEqual({ status: "error" });
    expect(paths).toEqual(["/persons/a"]);
  });

  it("tries polities only after a person is not found", async () => {
    const notFound: Result = { status: "not-found" };
    for (const [second, expected] of [
      [
        { status: "ok", data: { name: "Nhà A" } },
        { status: "ok", root: { slug: "a", name: "Nhà A" } },
      ],
      [notFound, { status: "not-found" }],
      [{ status: "error" }, { status: "error" }],
    ] as [Result, unknown][]) {
      const { get, paths } = fakeGet(notFound, second);
      expect(await findGraphRoot("a", get)).toEqual(expected);
      expect(paths).toEqual(["/persons/a", "/polities/a"]);
    }
    const person = fakeGet({ status: "ok", data: { name: "Ông A" } });
    await findGraphRoot("a", person.get);
    expect(person.paths).toEqual(["/persons/a"]);
  });

  it("encodes the slug", async () => {
    const { get, paths } = fakeGet({ status: "not-found" }, { status: "not-found" });
    await findGraphRoot("a/b", get);
    expect(paths).toEqual(["/persons/a%2Fb", "/polities/a%2Fb"]);
  });
});
