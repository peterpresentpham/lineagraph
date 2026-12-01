import type { ApiResult } from "./api";

export type GraphRoot =
  | { status: "ok"; root: { slug: string; name: string } }
  | { status: "not-found" }
  | { status: "error" };

/**
 * The person or polity a graph link points at. Only a missing person means it may be a polity:
 * after a failed request, a second one could turn an outage into "not found".
 */
export async function findGraphRoot(
  slug: string,
  get: (path: string) => Promise<ApiResult<{ name: string }>>,
): Promise<GraphRoot> {
  const encoded = encodeURIComponent(slug);
  let result = await get(`/persons/${encoded}`);
  if (result.status === "not-found") result = await get(`/polities/${encoded}`);
  return result.status === "ok" ? { status: "ok", root: { slug, name: result.data.name } } : result;
}
