import { computePace, countdown, isStale, riskScore } from "./time";
import type { Snapshot } from "./types";

const now = new Date("2026-12-18T12:00:00Z");
const iso = (msFromNow: number) => new Date(now.getTime() + msFromNow).toISOString();

describe("countdown", () => {
  test("past resetsAt reports reset, never a negative countdown", () => {
    expect(countdown(iso(-60_000), now)).toEqual({ kind: "reset" });
  });
  test("future resetsAt reports seconds remaining", () => {
    expect(countdown(iso(90_000), now)).toEqual({ kind: "in", sec: 90 });
  });
  test("missing resetsAt reports none", () => {
    expect(countdown(undefined, now)).toEqual({ kind: "none" });
  });
});

describe("computePace", () => {
  // 5h window, half elapsed (2.5h remaining)
  const win = 5 * 3600;
  const resetsAt = iso(2.5 * 3600 * 1000);
  test("usage well ahead of elapsed time is 'ahead'", () => {
    expect(computePace(80, resetsAt, win, now)).toBe("ahead");
  });
  test("usage well behind elapsed time is 'behind'", () => {
    expect(computePace(35, resetsAt, win, now)).toBe("behind");
  });
  test("usage within ±10%p of elapsed time is 'ok'", () => {
    expect(computePace(58, resetsAt, win, now)).toBe("ok");
    expect(computePace(42, resetsAt, win, now)).toBe("ok");
  });
});

describe("isStale", () => {
  test("older than 3x interval is stale", () => {
    expect(isStale(iso(-901_000), 300, now)).toBe(true);
  });
  test("within 3x interval is fresh", () => {
    expect(isStale(iso(-899_000), 300, now)).toBe(false);
  });
});

describe("riskScore", () => {
  const base = { accountId: "a", fetchedAt: iso(0) } as const;
  const sub = (id: string, pcts: number[]): Snapshot => ({
    ...base, providerId: id, status: "ok",
    windows: pcts.map((p, i) => ({ id: `w${i}`, label: "x", usedPct: p })),
  });
  test("uses the highest window usage", () => {
    expect(riskScore(sub("c", [10, 90]))).toBe(90);
  });
  test("payg risk is 100 minus remaining ratio", () => {
    const s: Snapshot = { ...base, providerId: "or", status: "ok",
      balance: { amount: 25, currency: "USD", total: 100 } };
    expect(riskScore(s)).toBe(75);
  });
  test("error and auth_required sort last", () => {
    const err: Snapshot = { ...base, providerId: "e", status: "error" };
    const sorted = [err, sub("a", [10]), sub("b", [90])].sort((x, y) => riskScore(y) - riskScore(x));
    expect(sorted.map((s) => s.providerId)).toEqual(["b", "a", "e"]);
    expect(riskScore({ ...base, providerId: "x", status: "auth_required" })).toBe(-1);
  });
});
