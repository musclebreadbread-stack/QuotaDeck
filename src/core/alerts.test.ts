import { evaluateAlerts, billingDue, inQuietHours, type AlertRules } from "./alerts";
import type { Snapshot } from "./types";

const now = new Date(2026, 11, 18, 14, 0);
const rules: AlertRules = { thresholds: [80, 95], onReset: false };
const snap = (pct: number, extra: Partial<Snapshot> = {}): Snapshot => ({
  providerId: "claude", accountId: "c", status: "ok", fetchedAt: now.toISOString(),
  windows: [{ id: "five_hour", label: "window.five_hour", usedPct: pct }], ...extra,
});

test("crossing 80% upward alerts once", () => {
  const a = evaluateAlerts(snap(79), snap(81), rules, now);
  expect(a).toHaveLength(1);
  expect(a[0]).toMatchObject({ kind: "threshold", threshold: 80, windowId: "five_hour" });
});

test("staying above the threshold does not alert again", () => {
  expect(evaluateAlerts(snap(81), snap(85), rules, now)).toHaveLength(0);
});

test("after a reset the threshold re-arms", () => {
  expect(evaluateAlerts(snap(85), snap(5), rules, now)).toHaveLength(0);
  expect(evaluateAlerts(snap(5), snap(81), rules, now)).toHaveLength(1);
});

test("jumping past both thresholds alerts for each", () => {
  expect(evaluateAlerts(snap(50), snap(96), rules, now).map((a) => (a.kind === "threshold" ? a.threshold : null))).toEqual([80, 95]);
});

test("first snapshot above a threshold alerts (no previous data)", () => {
  expect(evaluateAlerts(undefined, snap(90), rules, now)).toHaveLength(1);
});

test("quiet hours suppress everything, including ranges across midnight", () => {
  const quiet = { ...rules, quietHours: { from: "22:00", to: "07:00" } };
  const night = new Date(2026, 11, 18, 23, 30);
  expect(evaluateAlerts(snap(79), snap(81), quiet, night)).toHaveLength(0);
  expect(inQuietHours({ from: "22:00", to: "07:00" }, new Date(2026, 11, 18, 6, 59))).toBe(true);
  expect(inQuietHours({ from: "22:00", to: "07:00" }, new Date(2026, 11, 18, 7, 0))).toBe(false);
  expect(inQuietHours({ from: "12:00", to: "13:00" }, new Date(2026, 11, 18, 12, 30))).toBe(true);
});

test("balance dropping below the floor alerts once", () => {
  const bal = (amount: number) => snap(0, { windows: undefined, balance: { amount, currency: "USD" } });
  const r = { ...rules, balanceFloor: { amount: 5, currency: "USD" } };
  expect(evaluateAlerts(bal(5.1), bal(4.9), r, now)).toEqual([expect.objectContaining({ kind: "balance" })]);
  expect(evaluateAlerts(bal(4.9), bal(4.5), r, now)).toHaveLength(0);
});

test("reset notification when a window's reset time passed and usage dropped", () => {
  const before = snap(90, { windows: [{ id: "five_hour", label: "x", usedPct: 90, resetsAt: new Date(now.getTime() - 60_000).toISOString() }] });
  const r = { ...rules, onReset: true };
  expect(evaluateAlerts(before, snap(0), r, now)).toEqual([expect.objectContaining({ kind: "reset" })]);
  expect(evaluateAlerts(before, snap(0), rules, now)).toHaveLength(0);
});

test("billing reminder fires exactly N days before", () => {
  expect(billingDue("2026-12-21", 3, now)).toBe(true);
  expect(billingDue("2026-12-22", 3, now)).toBe(false);
  expect(billingDue(undefined, 3, now)).toBe(false);
});
