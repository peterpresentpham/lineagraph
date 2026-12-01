export type DatabaseTarget = { hosts: string[]; database: string };

// `::1` is left out on purpose: the `postgres` client reads that host as "[".
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

/** Throws unless every host is local, or `allowRemote` is set. */
export function assertWritableTarget(target: DatabaseTarget, allowRemote: boolean): void {
  if (allowRemote) return;
  if (target.hosts.length > 0 && target.hosts.every((host) => LOCAL_HOSTS.has(host))) return;
  throw new Error(
    `Từ chối ghi vào database "${target.database}" (host: ${target.hosts.join(", ") || "không rõ"}): ` +
      "chỉ được ghi vào localhost hoặc 127.0.0.1",
  );
}
