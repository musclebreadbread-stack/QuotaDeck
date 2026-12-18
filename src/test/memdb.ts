import initSqlJs from "sql.js";
import type { SqlDriver } from "../core/db";

/** In-memory SQLite (sql.js) behind the same seam as tauri-plugin-sql. */
export async function memoryDriver(): Promise<SqlDriver> {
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
