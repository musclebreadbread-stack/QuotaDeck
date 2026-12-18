import type { Snapshot } from "./types";

/** Thin seam over tauri-plugin-sql (and sql.js in tests). Params use $1, $2 ... */
export interface SqlDriver {
  execute(sql: string, params?: unknown[]): Promise<void>;
  select<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

const DAY = 86_400_000;
export const RETENTION_DAYS = { limits: 30, balances: 365, events: 90 } as const;

const MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS limit_snapshots (account_id TEXT NOT NULL, ts TEXT NOT NULL, window_id TEXT NOT NULL, used_pct REAL NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_limit_acct_ts ON limit_snapshots(account_id, ts)`,
  `CREATE TABLE IF NOT EXISTS balance_snapshots (account_id TEXT NOT NULL, ts TEXT NOT NULL, amount REAL NOT NULL, currency TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_balance_acct_ts ON balance_snapshots(account_id, ts)`,
  `CREATE TABLE IF NOT EXISTS usage_events (msg_id TEXT PRIMARY KEY, tool TEXT NOT NULL, model TEXT NOT NULL, day TEXT NOT NULL,
     input INTEGER NOT NULL, output INTEGER NOT NULL, cache_read INTEGER NOT NULL, cache_write INTEGER NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS idx_events_day ON usage_events(day)`,
  `CREATE TABLE IF NOT EXISTS log_offsets (path TEXT PRIMARY KEY, offset INTEGER NOT NULL, size INTEGER NOT NULL, model TEXT)`,
];

export function createDb(drv: SqlDriver) {
  return {
    drv,
    async migrate() {
      for (const m of MIGRATIONS) await drv.execute(m);
    },
    async saveSnapshot(s: Snapshot) {
      if (s.status !== "ok") return;
      for (const w of s.windows ?? []) {
        await drv.execute(
          "INSERT INTO limit_snapshots (account_id, ts, window_id, used_pct) VALUES ($1, $2, $3, $4)",
          [s.accountId, s.fetchedAt, w.id, w.usedPct],
        );
      }
      if (s.balance) {
        await drv.execute(
          "INSERT INTO balance_snapshots (account_id, ts, amount, currency) VALUES ($1, $2, $3, $4)",
          [s.accountId, s.fetchedAt, s.balance.amount, s.balance.currency],
        );
      }
    },
    async balanceHistory(accountId: string, sinceIso: string) {
      return drv.select<{ ts: string; amount: number }>(
        "SELECT ts, amount FROM balance_snapshots WHERE account_id = $1 AND ts >= $2 ORDER BY ts",
        [accountId, sinceIso],
      );
    },
    /** Latest used_pct per (account, window): the alert baseline after a restart. */
    async lastWindows(): Promise<Record<string, { id: string; usedPct: number }[]>> {
      const rows = await drv.select<{ account_id: string; window_id: string; used_pct: number }>(
        `SELECT l.account_id, l.window_id, l.used_pct FROM limit_snapshots l
         WHERE l.ts = (SELECT MAX(ts) FROM limit_snapshots m WHERE m.account_id = l.account_id AND m.window_id = l.window_id)`,
      );
      const out: Record<string, { id: string; usedPct: number }[]> = {};
      for (const r of rows) (out[r.account_id] ??= []).push({ id: r.window_id, usedPct: r.used_pct });
      return out;
    },
    async limitHistory(accountId: string, sinceIso: string) {
      return drv.select<{ ts: string; window_id: string; used_pct: number }>(
        "SELECT ts, window_id, used_pct FROM limit_snapshots WHERE account_id = $1 AND ts >= $2 ORDER BY ts",
        [accountId, sinceIso],
      );
    },
    async prune(now: Date) {
      const cut = (d: number) => new Date(now.getTime() - d * DAY).toISOString();
      await drv.execute("DELETE FROM limit_snapshots WHERE ts < $1", [cut(RETENTION_DAYS.limits)]);
      await drv.execute("DELETE FROM balance_snapshots WHERE ts < $1", [cut(RETENTION_DAYS.balances)]);
      await drv.execute("DELETE FROM usage_events WHERE day < $1", [cut(RETENTION_DAYS.events).slice(0, 10)]);
    },
  };
}

export type Db = ReturnType<typeof createDb>;
