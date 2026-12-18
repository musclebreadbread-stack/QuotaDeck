import type { Snapshot } from "../core/types";

export type LastWindows = Record<string, { id: string; usedPct: number }[]>;

/**
 * The last stored usage of an account's windows, as a stand-in for the previous snapshot
 * after a restart. Without it, every window above a threshold would alert again on launch.
 */
export function baselineFor(accountId: string, last: LastWindows): Snapshot | undefined {
  const rows = last[accountId];
  if (!rows?.length) return undefined;
  return {
    providerId: "", accountId, status: "ok", fetchedAt: "",
    windows: rows.map((r) => ({ id: r.id, label: "", usedPct: r.usedPct })),
  };
}
