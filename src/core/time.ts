import type { Pace, Snapshot } from "./types";

export type Countdown = { kind: "none" } | { kind: "reset" } | { kind: "in"; sec: number };

const PACE_TOLERANCE_PCT = 10;

export function countdown(resetsAt: string | undefined, now: Date): Countdown {
  if (!resetsAt) return { kind: "none" };
  const ms = Date.parse(resetsAt) - now.getTime();
  if (Number.isNaN(ms)) return { kind: "none" };
  if (ms <= 0) return { kind: "reset" };
  return { kind: "in", sec: Math.round(ms / 1000) };
}

export function computePace(usedPct: number, resetsAt: string, windowSec: number, now: Date): Pace {
  const remainingSec = Math.max(0, (Date.parse(resetsAt) - now.getTime()) / 1000);
  const elapsedPct = Math.min(100, Math.max(0, (1 - remainingSec / windowSec) * 100));
  const diff = usedPct - elapsedPct;
  if (diff > PACE_TOLERANCE_PCT) return "ahead";
  if (diff < -PACE_TOLERANCE_PCT) return "behind";
  return "ok";
}

export function isStale(fetchedAt: string, intervalSec: number, now: Date): boolean {
  return now.getTime() - Date.parse(fetchedAt) > intervalSec * 3 * 1000;
}

export function riskScore(s: Snapshot): number {
  if (s.status === "auth_required" || s.status === "error" || s.status === "unsupported") return -1;
  if (s.windows && s.windows.length > 0) return Math.max(...s.windows.map((w) => w.usedPct));
  if (s.balance && s.balance.total && s.balance.total > 0) {
    return 100 - (s.balance.amount / s.balance.total) * 100;
  }
  return 0;
}
