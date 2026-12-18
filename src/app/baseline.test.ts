import { baselineFor } from "./baseline";
import { evaluateAlerts } from "../core/alerts";
import type { Snapshot } from "../core/types";

const rules = { thresholds: [80, 95], onReset: true };
const now = new Date("2026-12-18T00:00:00Z");
const next: Snapshot = {
  providerId: "claude", accountId: "claude-1", status: "ok", fetchedAt: now.toISOString(),
  windows: [{ id: "five_hour", label: "window.five_hour", usedPct: 86 }],
};

test("a restart uses the stored baseline, so a window already above a threshold does not alert again", () => {
  const prev = baselineFor("claude-1", { "claude-1": [{ id: "five_hour", usedPct: 85 }] });
  expect(evaluateAlerts(prev, next, rules, now)).toEqual([]);
});

test("a window that crossed a threshold while the app was closed still alerts", () => {
  const prev = baselineFor("claude-1", { "claude-1": [{ id: "five_hour", usedPct: 60 }] });
  expect(evaluateAlerts(prev, next, rules, now)).toHaveLength(1);
});

test("no stored history means no baseline", () => {
  expect(baselineFor("other", {})).toBeUndefined();
});
