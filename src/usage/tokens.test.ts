import { priceFor, costUsd } from "./pricing";
import { ingestEvents, dailyTotals, modelCosts, localDay } from "./tokens";
import { createDb } from "../core/db";
import { memoryDriver } from "../test/memdb";

test("$3/$15 model with 1M input and 1M output costs $18", () => {
  const p = { input: 3, output: 15 };
  expect(costUsd({ input: 1_000_000, output: 1_000_000, cache_read: 0, cache_write: 0 }, p)).toBe(18);
});

test("prices match by longest model-id prefix, overrides win, unknown models have no price", () => {
  expect(priceFor("claude-opus-5-5-20260922")).toMatchObject({ input: 4, output: 20 });
  expect(priceFor("gpt-6.1-sol")).toMatchObject({ input: 2, output: 10, cacheRead: 0.1 });
  expect(priceFor("claude-opus-5-5", { "claude-opus-5-5": { input: 1, output: 2 } })).toEqual({ input: 1, output: 2 });
  expect(priceFor("mystery-model")).toBeUndefined();
});

test("cache reads and writes use their own rates", () => {
  const p = priceFor("claude-sonnet-5-5")!;
  expect(costUsd({ input: 0, output: 0, cache_read: 1_000_000, cache_write: 1_000_000 }, p)).toBeCloseTo(0.1 + 2.5);
});

const ev = (id: string, model: string, ts: string, input: number, output: number) =>
  ({ msg_id: id, tool: model.startsWith("gpt") ? "codex" : "claude", model, ts, input, output, cache_read: 0, cache_write: 0 });

test("re-ingesting an id replaces it (streamed duplicates count once, last value wins)", async () => {
  const db = createDb(await memoryDriver());
  await db.migrate();
  await ingestEvents(db, [ev("a", "claude-opus-5-5", "2026-12-17T10:00:00Z", 10, 5)]);
  await ingestEvents(db, [ev("a", "claude-opus-5-5", "2026-12-17T10:00:00Z", 10, 50)]);
  const rows = await db.drv.select<{ output: number }>("SELECT output FROM usage_events");
  expect(rows).toEqual([{ output: 50 }]);
});

test("daily totals per tool for the last 7 local days, and top models by cost", async () => {
  const db = createDb(await memoryDriver());
  await db.migrate();
  const now = new Date(2026, 11, 18, 12);
  await ingestEvents(db, [
    ev("1", "claude-opus-5-5", new Date(2026, 11, 18, 9).toISOString(), 1_000_000, 0),
    ev("2", "gpt-6.1-sol", new Date(2026, 11, 17, 9).toISOString(), 500_000, 100_000),
    ev("3", "claude-opus-5-5", new Date(2026, 11, 1, 9).toISOString(), 1, 1), // older than 7 days
  ]);
  const days = await dailyTotals(db, 7, now);
  expect(days.length).toBe(7);
  expect(days.at(-1)).toMatchObject({ day: localDay(now.toISOString()), claude: 1_000_000, codex: 0 });
  expect(days.at(-2)).toMatchObject({ codex: 600_000 });

  const costs = await modelCosts(db, 30, 5, now, {});
  expect(costs[0].model).toBe("claude-opus-5-5");
  expect(costs[0].costUsd).toBeCloseTo(4, 3); // includes the tiny Dec 1 event (within 30 days)
  expect(costs[1]).toMatchObject({ model: "gpt-6.1-sol", costUsd: 2 });
});
