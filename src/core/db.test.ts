import initSqlJs from "sql.js";
import { createDb, type SqlDriver } from "./db";
import type { Snapshot } from "./types";

async function memoryDriver(): Promise<SqlDriver> {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  return {
    async execute(sql, params = []) {
      db.run(sql, params as never);
    },
    async select<T>(sql: string, params: unknown[] = []) {
      const stmt = db.prepare(sql);
      stmt.bind(params as never);
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      stmt.free();
      return rows;
    },
  };
}

const now = new Date("2026-12-18T00:00:00Z");
const daysAgo = (d: number) => new Date(now.getTime() - d * 86400_000).toISOString();

test("saves window and balance snapshots and prunes expired rows", async () => {
  const drv = await memoryDriver();
  const db = createDb(drv);
  await db.migrate();
  const s = (fetchedAt: string): Snapshot => ({
    providerId: "claude", accountId: "a", status: "ok", fetchedAt,
    windows: [{ id: "five_hour", label: "x", usedPct: 40 }],
    balance: { amount: 12.5, currency: "USD" },
  });
  await db.saveSnapshot(s(daysAgo(31)));
  await db.saveSnapshot(s(daysAgo(1)));
  await db.saveSnapshot(s(daysAgo(400)));
  expect((await drv.select("SELECT * FROM limit_snapshots")).length).toBe(3);

  await db.prune(now);
  expect((await drv.select("SELECT * FROM limit_snapshots")).length).toBe(1);
  expect((await drv.select("SELECT * FROM balance_snapshots")).length).toBe(2);
});

test("migrate is idempotent", async () => {
  const db = createDb(await memoryDriver());
  await db.migrate();
  await db.migrate();
});

test("non-ok snapshots are not persisted", async () => {
  const drv = await memoryDriver();
  const db = createDb(drv);
  await db.migrate();
  await db.saveSnapshot({ providerId: "c", accountId: "a", status: "error", fetchedAt: daysAgo(0) });
  expect((await drv.select("SELECT * FROM limit_snapshots")).length).toBe(0);
});
