import type { Db } from "../core/db";
import { costUsd, priceFor, type Price } from "./pricing";

export interface UsageEventTs {
  msg_id: string;
  tool: string;
  model: string;
  ts: string;
  input: number;
  output: number;
  cache_read: number;
  cache_write: number;
}

const pad = (n: number) => String(n).padStart(2, "0");
/** YYYY-MM-DD in the user's local time zone. */
export function localDay(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

const BATCH = 200; // 8 params per row; stays far below SQLite's bind limit

/** Multi-row INSERT OR REPLACE: the last value per msg_id wins. Batched to keep IPC round trips low. */
export async function ingestEvents(db: Db, events: UsageEventTs[]): Promise<void> {
  for (let i = 0; i < events.length; i += BATCH) {
    const chunk = events.slice(i, i + BATCH);
    const values = chunk.map((_, j) => `(${Array.from({ length: 8 }, (_, k) => `$${j * 8 + k + 1}`).join(", ")})`).join(", ");
    const params = chunk.flatMap((e) => [e.msg_id, e.tool, e.model, localDay(e.ts), e.input, e.output, e.cache_read, e.cache_write]);
    await db.drv.execute(
      `INSERT OR REPLACE INTO usage_events (msg_id, tool, model, day, input, output, cache_read, cache_write) VALUES ${values}`,
      params,
    );
  }
}

export interface DayTotal {
  day: string;
  claude: number;
  codex: number;
  gemini: number;
}

/** Total tokens (input + output + cache) per tool for each of the last `days` local days, oldest first. */
export async function dailyTotals(db: Db, days: number, now: Date): Promise<DayTotal[]> {
  const list: DayTotal[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12);
    list.push({ day: localDay(d.toISOString()), claude: 0, codex: 0, gemini: 0 });
  }
  const rows = await db.drv.select<{ day: string; tool: string; n: number }>(
    `SELECT day, tool, SUM(input + output + cache_read + cache_write) AS n FROM usage_events WHERE day >= $1 GROUP BY day, tool`,
    [list[0].day],
  );
  for (const r of rows) {
    const d = list.find((x) => x.day === r.day);
    if (d && (r.tool === "claude" || r.tool === "codex" || r.tool === "gemini")) d[r.tool] = Number(r.n);
  }
  return list;
}

export interface ModelCost {
  model: string;
  tokens: number;
  costUsd: number | null; // null = no known price
}

export async function modelCosts(db: Db, days: number, top: number, now: Date, overrides: Record<string, Price>): Promise<ModelCost[]> {
  const since = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - days + 1, 12).toISOString());
  const rows = await db.drv.select<{ model: string; input: number; output: number; cache_read: number; cache_write: number }>(
    `SELECT model, SUM(input) AS input, SUM(output) AS output, SUM(cache_read) AS cache_read, SUM(cache_write) AS cache_write
     FROM usage_events WHERE day >= $1 GROUP BY model`,
    [since],
  );
  return rows
    .map((r) => {
      const t = { input: Number(r.input), output: Number(r.output), cache_read: Number(r.cache_read), cache_write: Number(r.cache_write) };
      const p = priceFor(r.model, overrides);
      return { model: r.model, tokens: t.input + t.output + t.cache_read + t.cache_write, costUsd: p ? costUsd(t, p) : null };
    })
    .sort((a, b) => (b.costUsd ?? -1) - (a.costUsd ?? -1) || b.tokens - a.tokens)
    .slice(0, top);
}
