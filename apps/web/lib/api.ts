import { cache } from "react";
import { notFound } from "next/navigation";
import { API_URL } from "./site";
import type { RegistryItem } from "./types";

// Pages share one fetch per path within a request (React `cache`), so a page and its
// generateMetadata no longer call the API twice. Data is reused for a minute across requests.
const REVALIDATE_SECONDS = 60;
// A hung API must not hold a page render (and the visitor) for longer than this.
const TIMEOUT_MS = 5000;

// The last good answer per path. When the API is down or slow, a page is served from this instead
// of an error screen: a stale list of dynasties is far better for a visitor than none. Lives in the
// server process, so it is lost on restart, and is capped so it cannot grow without bound.
const lastGood = new Map<string, unknown>();
const MAX_REMEMBERED = 500;

function remember(path: string, data: unknown) {
  lastGood.delete(path);
  lastGood.set(path, data);
  if (lastGood.size > MAX_REMEMBERED) lastGood.delete(lastGood.keys().next().value!);
}

type Answer = { found: true; data: unknown } | { found: false };

const fetchJson = cache(async (path: string, fresh: boolean): Promise<Answer> => {
  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      ...(fresh ? { cache: "no-store" as const } : { next: { revalidate: REVALIDATE_SECONDS } }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    if (lastGood.has(path)) return { found: true, data: lastGood.get(path) };
    throw err;
  }
  // A missing record is a real answer, not an outage: never replaced by stale data.
  if (response.status === 404) return { found: false };
  if (!response.ok) {
    if (lastGood.has(path)) return { found: true, data: lastGood.get(path) };
    // Not shown to visitors (the error page does that); this is what shows in the server log.
    const body = (await response.json().catch(() => null)) as {
      code?: string;
      error?: string;
      requestId?: string;
    } | null;
    throw new Error(
      `API ${path} failed with ${response.status}${body?.code ? ` ${body.code}` : ""}` +
        `${body?.error ? `: ${body.error}` : ""}${body?.requestId ? ` (requestId ${body.requestId})` : ""}`,
    );
  }
  const data = await response.json();
  remember(path, data);
  return { found: true, data };
});

// Public read-only API; the web app never sends credentials. `fresh` skips the one-minute
// reuse, for results that depend on what the visitor just typed. A missing record shows the 404 page.
export async function apiGet<T>(path: string, options?: { fresh?: boolean }): Promise<T> {
  const answer = await fetchJson(path, options?.fresh ?? false);
  if (!answer.found) notFound();
  return answer.data as T;
}

export type ApiResult<T> =
  { status: "ok"; data: T } | { status: "not-found" } | { status: "error" };

// Like apiGet, for a page that says itself whether the record is missing or the API failed.
export async function apiResult<T>(path: string): Promise<ApiResult<T>> {
  try {
    const answer = await fetchJson(path, false);
    return answer.found ? { status: "ok", data: answer.data as T } : { status: "not-found" };
  } catch {
    return { status: "error" };
  }
}

export async function getLabels(table: string): Promise<Record<string, string>> {
  const items = await apiGet<RegistryItem[]>(`/registries/${table}`);
  return Object.fromEntries(items.map((i) => [i.code, i.label]));
}
