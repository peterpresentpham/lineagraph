// Adds the events in events-data.ts. Can be re-run: an event whose slug exists is left as it is,
// so edits made in the admin are kept. Everything the events refer to is checked before the first
// write. It only writes to a local database unless --allow-remote-database is passed.
//
// Run with: pnpm db:events [--check]   (after db:seed and db:sample; --check writes nothing)

import { pathToFileURL } from "node:url";
import { sql as dsql } from "drizzle-orm";
import { db, sql } from "../db";
import { createCitation, createEvent, createSource, eventInput } from "../index";
import { assertWritableTarget } from "./database-guard";
import { events } from "./events-data";
import { findCitation, findNode } from "./find-existing";

const SOURCE = "Wikipedia tiếng Việt";

async function ensureSource() {
  const [existing] = await db.execute<{ id: string }>(
    dsql`select id from kg.source where title = ${SOURCE} limit 1`,
  );
  if (existing) return existing.id;
  const row = await createSource({
    title: SOURCE,
    author: null,
    kind: "bách khoa mở",
    url: "https://vi.wikipedia.org",
    reliability: 3,
    license: "CC BY-SA 4.0",
    note: null,
  });
  return row.id;
}

/** Ids of every person and polity taking part; throws with the full list of what is missing. */
async function resolveReferences() {
  const ids = new Map<string, string>();
  const missing: string[] = [];
  for (const { slug, kind } of events.flatMap((e) => e.parts ?? [])) {
    if (ids.has(slug) || missing.includes(slug)) continue;
    const id = await findNode(slug, kind ?? "person");
    if (id) ids.set(slug, id);
    else missing.push(slug);
  }
  if (missing.length > 0) throw new Error(`Thiếu nhân vật hoặc chính thể: ${missing.join(", ")}`);

  const codes = async (table: "event_type" | "participant_role") => {
    const rows = await db.execute<{ code: string }>(
      dsql`select code from history.${dsql.identifier(table)}`,
    );
    return new Set(rows.map((r) => r.code));
  };
  const [types, roles] = [await codes("event_type"), await codes("participant_role")];
  if (events.some((e) => !types.has(e.type) || (e.parts ?? []).some((p) => !roles.has(p.role)))) {
    throw new Error("Danh mục loại sự kiện hoặc vai trò còn thiếu: chạy `pnpm db:seed` trước");
  }
  return ids;
}

async function main() {
  // What the client will really connect to, not a second reading of DATABASE_URL.
  const target = { hosts: [sql.options.host].flat(), database: sql.options.database };
  const checkOnly = process.argv.includes("--check");
  console.log(`Database: ${target.database} (host: ${target.hosts.join(", ")})`);
  if (!checkOnly) {
    assertWritableTarget(target, process.argv.includes("--allow-remote-database"));
  }

  const nodeIds = await resolveReferences();
  const eventIds = new Map<string, string>();
  for (const e of events) {
    const id = await findNode(e.slug, "event");
    if (id) eventIds.set(e.slug, id);
  }
  console.log(`${events.length} sự kiện, ${eventIds.size} đã có.`);
  if (checkOnly) return;

  const sourceId = await ensureSource();
  for (const e of events) {
    let id = eventIds.get(e.slug);
    if (!id) {
      const input = eventInput.parse({
        names: [
          { name: e.name, kind: "common", isPrimary: true, language: "vi" },
          ...(e.otherNames ?? []).map((name) => ({
            name,
            kind: "common",
            isPrimary: false,
            language: "vi",
          })),
        ],
        eventType: e.type,
        summary: e.summary,
        outcome: e.outcome,
        start: e.start,
        end: e.end,
        parentEventId: e.parent ? eventIds.get(e.parent) : null,
        participants: (e.parts ?? []).map((p) => ({
          nodeId: nodeIds.get(p.slug)!,
          role: p.role,
          side: p.side ?? null,
          note: p.note ?? null,
        })),
      });
      id = (await createEvent(input, { slug: e.slug })).id;
      eventIds.set(e.slug, id);
      console.log(`+ ${e.name}`);
    }
    // Checked on its own: an earlier run may have stopped between the event and the citation.
    const citation = {
      subjectTable: "event" as const,
      subjectId: id,
      sourceId,
      locator: `Bài “${e.article}”`,
    };
    if (await findCitation(citation)) continue;
    await createCitation({ ...citation, quote: null, confidence: 3, stance: "supports" });
  }
  console.log("Hoàn tất.");
}

const entry = process.argv[1];
if (entry && import.meta.url === pathToFileURL(entry).href) {
  main()
    .catch((err) => {
      console.error(err instanceof Error ? err.message : err);
      process.exitCode = 1;
    })
    .finally(() => sql.end());
}
