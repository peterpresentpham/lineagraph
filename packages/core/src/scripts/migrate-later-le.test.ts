import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Runs the real commands as child processes against a new database, created on the server of
// TEST_DATABASE_URL and dropped at the end. Without TEST_DATABASE_URL the whole file is skipped.
// The cases share that database and run in order.
const url = process.env.TEST_DATABASE_URL;
const TIMEOUT = 120_000;
const coreDir = fileURLToPath(new URL("../..", import.meta.url));
const SCRIPT = ["tsx", "src/scripts/migrate-later-le.ts"];

function run(databaseUrl: string, args: string[]) {
  const result = spawnSync("pnpm", ["exec", ...args], {
    cwd: coreDir,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: "utf8",
    timeout: TIMEOUT,
  });
  return { status: result.status, output: `${result.stdout}${result.stderr}` };
}

describe.skipIf(!url)("the sample data script", { timeout: TIMEOUT }, () => {
  const name = `lineagraph_sample_test_${process.pid}_${Date.now()}`;
  let created = false;
  let server: postgres.Sql;
  let sample: postgres.Sql;
  let sampleUrl: string;

  const runScript = () => run(sampleUrl, SCRIPT);

  function runOk(args: string[]) {
    const { status, output } = run(sampleUrl, args);
    expect(status, output).toBe(0);
  }

  /** The ids of the rows a re-run must keep, and the number of rows that have no stable id. */
  async function snapshot() {
    const ids: Record<string, string[]> = {};
    for (const table of ["kg.node", "kg.source", "kg.citation", "kg.relation", "history.tenure"]) {
      const rows = await sample<{ id: string }[]>`select id from ${sample(table)} order by id`;
      ids[table] = rows.map((r) => r.id);
    }
    const counts: Record<string, number> = {};
    for (const table of ["kg.name", "kg.fuzzy_date", "history.tenure_era"]) {
      const [row] = await sample<{ n: number }[]>`select count(*)::int as n from ${sample(table)}`;
      counts[table] = row!.n;
    }
    return { ids, counts };
  }

  beforeAll(async () => {
    server = postgres(url!, { max: 1 });
    await server`create database ${server(name)}`;
    created = true;
    const target = new URL(url!);
    target.pathname = `/${name}`;
    sampleUrl = target.href;
    sample = postgres(sampleUrl, { max: 1 });
    runOk(["drizzle-kit", "migrate"]);
    runOk(["tsx", "src/scripts/seed.ts"]);
  }, TIMEOUT);

  afterAll(async () => {
    await sample?.end();
    if (created) await server`drop database ${server(name)}`;
    await server?.end();
  }, TIMEOUT);

  it("declares the expected unique slugs", async () => {
    // The script module opens a (lazy) client for DATABASE_URL on import.
    process.env.DATABASE_URL = sampleUrl;
    const { persons, polities } = await import("./migrate-later-le");
    const slugs = new Map([...persons, ...polities].map((r) => [r.key, r.slug]));
    expect(persons).toHaveLength(50);
    expect(polities).toHaveLength(2);
    expect(new Set(slugs.values()).size).toBe(52);
    const special: Record<string, string> = {
      kham_duc: "kham-duc-hoang-hau",
      trang_thuan: "trang-thuan-hoang-hau",
      truong_lac: "truong-lac-hoang-hau",
    };
    for (const [key, slug] of slugs) expect(slug).toBe(special[key] ?? key.replaceAll("_", "-"));
    const slugByName = new Map(persons.map((p) => [p.name, p.slug]));
    expect(slugByName.get("Lê Hiến Tông")).toBe("le-hien-tong");
    expect(slugByName.get("Lê Hiển Tông")).toBe("le-hien-tong-2");
    expect(slugByName.get("Trịnh Căn")).toBe("trinh-can");
    expect(slugByName.get("Trịnh Cán")).toBe("trinh-can-2");
  });

  it("creates the expected data on the first run", async () => {
    runOk(SCRIPT);
    const [counts] = await sample`
      select (select count(*)::int from history.person) as persons,
             (select count(*)::int from history.polity) as polities,
             (select count(*)::int from history.tenure) as tenures,
             (select count(*)::int from kg.relation) as relations,
             (select count(*)::int from kg.citation) as citations,
             (select count(*)::int from kg.source) as sources`;
    expect(counts).toEqual({
      persons: 51,
      polities: 3,
      tenures: 45,
      relations: 97,
      citations: 50,
      sources: 3,
    });
    const relations = await sample`
      select type, importance, count(*)::int as n from kg.relation
      group by type, importance order by type, importance`;
    expect([...relations]).toEqual([
      { type: "founder_of", importance: 5, n: 2 },
      { type: "parent_of", importance: 3, n: 40 },
      { type: "sibling_of", importance: 3, n: 6 },
      { type: "spouse_of", importance: 3, n: 6 },
      { type: "successor_of", importance: 5, n: 43 },
    ]);
    const tenures = await sample`
      select n.slug, t.office_type, t.seq from history.tenure t join kg.node n on n.id = t.person_id
      where n.slug = 'le-than-tong' or (n.slug = 'nguyen-kim' and t.office_type = 'regent')
      order by n.slug, t.seq`;
    expect([...tenures]).toEqual([
      { slug: "le-than-tong", office_type: "emperor", seq: 17 },
      { slug: "le-than-tong", office_type: "emperor", seq: 19 },
      { slug: "nguyen-kim", office_type: "regent", seq: null },
    ]);
  });

  it("changes nothing on a second run", async () => {
    const before = await snapshot();
    runOk(SCRIPT);
    expect(await snapshot()).toEqual(before);
  });

  it("fills in records missing after a partial run", async () => {
    const before = await snapshot();
    const removed: string[] = [];
    // A tenure without eras, so that only its own row has to go.
    const [tenure] = await sample<{ id: string }[]>`
      delete from history.tenure where id = (
        select t.id from history.tenure t
        where not exists (select 1 from history.tenure_era e where e.tenure_id = t.id)
        order by t.id limit 1) returning id`;
    removed.push(tenure!.id);
    for (const type of ["spouse_of", "parent_of"]) {
      const [relation] = await sample<{ id: string }[]>`
        delete from kg.relation where id = (
          select id from kg.relation where type = ${type} order by id limit 1) returning id`;
      removed.push(relation!.id);
    }
    const [citation] = await sample<{ id: string }[]>`
      delete from kg.citation where id = (
        select id from kg.citation order by id limit 1) returning id`;
    removed.push(citation!.id);

    runOk(SCRIPT);
    const after = await snapshot();
    for (const [table, ids] of Object.entries(before.ids)) {
      expect(after.ids[table], table).toHaveLength(ids.length);
      const kept = ids.filter((id) => !removed.includes(id));
      expect(after.ids[table], table).toEqual(expect.arrayContaining(kept));
    }
  });

  it("stops on a deleted or wrong-kind slug", async () => {
    const before = await snapshot();
    const expectStop = async () => {
      const { status, output } = runScript();
      expect(status).not.toBe(0);
      expect(output).toContain("slug=le-uy-muc");
      expect(await snapshot()).toEqual(before);
    };

    await sample`update kg.node set deleted_at = now() where slug = 'le-uy-muc'`;
    await expectStop();

    await sample`
      update kg.node set deleted_at = null, slug = 'le-uy-muc-moved' where slug = 'le-uy-muc'`;
    await sample`update kg.node set slug = 'le-uy-muc' where slug = 'chua-nguyen'`;
    await expectStop();
  });

  it("refuses a remote database before connecting", () => {
    const { status, output } = run("postgres://u:secret@db.example.invalid/x", SCRIPT);
    expect(status).not.toBe(0);
    expect(output).toContain("Từ chối ghi");
    expect(output).toContain("db.example.invalid");
    expect(output).not.toContain("secret");
  });

  it("never prints the password of an invalid URL", () => {
    for (const invalid of [
      // Rejected by `new URL`.
      "postgres://u:secret@localhost:5432,db.example.com:5432/x",
      // Accepted by `new URL`, rejected by the `postgres` client.
      "postgres://u:secret@,db.example.com/x",
    ]) {
      const { status, output } = run(invalid, SCRIPT);
      expect(status).not.toBe(0);
      expect(output).toContain("DATABASE_URL is invalid");
      expect(output).not.toContain("secret");
    }
  });
});
