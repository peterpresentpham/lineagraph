import { describe, expect, it } from "vitest";
import { assertWritableTarget } from "./database-guard";

const check = (hosts: string[], allowRemote = false) =>
  assertWritableTarget({ hosts, database: "x" }, allowRemote);

describe("assertWritableTarget", () => {
  it("accepts local hosts", () => {
    expect(() => check(["localhost"])).not.toThrow();
    expect(() => check(["127.0.0.1"])).not.toThrow();
  });

  it("rejects when any host is not local", () => {
    expect(() => check(["localhost", "db.example.com"])).toThrow("db.example.com");
    expect(() => check(["localhost.example.com"])).toThrow();
    expect(() => check(["["])).toThrow();
    expect(() => check([])).toThrow();
    expect(() => check(["db.example.com"], true)).not.toThrow();
  });
});
