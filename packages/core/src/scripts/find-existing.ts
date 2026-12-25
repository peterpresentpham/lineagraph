import { sql } from "drizzle-orm";
import { db } from "../db";

/**
 * The id of the node with this slug, or null when the slug is free. Deleted nodes keep their
 * slug, so a deleted or wrong-kind one is an error: the record can be neither used nor created.
 */
export async function findNode(
  slug: string,
  kind: "person" | "polity" | "event",
): Promise<string | null> {
  const [row] = await db.execute<{ id: string; kind: string; deleted: boolean }>(
    sql`select id, kind, deleted_at is not null as deleted from kg.node where slug = ${slug}`,
  );
  if (!row) return null;
  if (row.deleted) throw new Error(`Bản ghi có slug=${slug} đã bị xoá`);
  if (row.kind !== kind) throw new Error(`Bản ghi có slug=${slug} là ${row.kind}, cần ${kind}`);
  return row.id;
}

type TenureKey = {
  personId: string;
  polityId: string;
  officeType: string;
  seq: number | null;
  startEdtf: string | null;
};

/** Matched by `seq`; without one, by start date among the tenures that have no `seq` either. */
export async function findTenure(key: TenureKey): Promise<string | null> {
  const slot =
    key.seq === null
      ? sql`t.seq is null and sd.edtf = ${key.startEdtf}::text`
      : sql`t.seq = ${key.seq}::int`;
  const [row] = await db.execute<{ id: string }>(sql`
    select t.id from history.tenure t
    left join kg.fuzzy_date sd on sd.id = t.start_id
    where t.person_id = ${key.personId}::uuid and t.polity_id = ${key.polityId}::uuid
      and t.office_type = ${key.officeType} and ${slot}
    limit 1`);
  return row?.id ?? null;
}

type RelationKey = { type: string; fromId: string; toId: string; variant: string | null };

/** A symmetric relation is stored in one fixed direction, so it is looked up in both. */
export async function findRelation(key: RelationKey): Promise<string | null> {
  const [type] = await db.execute<{ is_primary: boolean; is_symmetric: boolean }>(
    sql`select is_primary, is_symmetric from kg.relation_type where code = ${key.type}`,
  );
  if (!type) throw new Error(`Loại quan hệ ${key.type} không tồn tại`);
  if (!type.is_primary) throw new Error(`Loại quan hệ ${key.type} không phải loại chính`);
  const [row] = await db.execute<{ id: string }>(sql`
    select id from kg.relation
    where type = ${key.type} and coalesce(variant, '') = ${key.variant ?? ""}
      and ((from_id = ${key.fromId}::uuid and to_id = ${key.toId}::uuid)
        or (${type.is_symmetric}::boolean
          and from_id = ${key.toId}::uuid and to_id = ${key.fromId}::uuid))
    limit 1`);
  return row?.id ?? null;
}

type CitationKey = {
  subjectTable?: "person" | "event";
  subjectId: string;
  sourceId: string;
  locator: string | null;
};

/** The citation of a person (the default) or an event, keyed like the table's unique index. */
export async function findCitation(key: CitationKey): Promise<string | null> {
  const [row] = await db.execute<{ id: string }>(sql`
    select id from kg.citation
    where subject_table = ${key.subjectTable ?? "person"} and subject_id = ${key.subjectId}::uuid
      and source_id = ${key.sourceId}::uuid and coalesce(locator, '') = ${key.locator ?? ""}
    limit 1`);
  return row?.id ?? null;
}
