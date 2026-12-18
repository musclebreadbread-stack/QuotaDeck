import type { Money, Snapshot } from "./types";

export interface AlertRules {
  thresholds: number[];
  onReset: boolean;
  /** compared only when currencies match */
  balanceFloor?: Money;
  quietHours?: { from: string; to: string };
}

export type AlertEvent =
  | { kind: "threshold"; accountId: string; windowId: string; threshold: number; usedPct: number }
  | { kind: "reset"; accountId: string; windowId: string }
  | { kind: "balance"; accountId: string; amount: Money };

const mins = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};

export function inQuietHours(q: { from: string; to: string }, now: Date): boolean {
  const t = now.getHours() * 60 + now.getMinutes();
  const a = mins(q.from), b = mins(q.to);
  return a <= b ? t >= a && t < b : t >= a || t < b;
}

/** Alerts fire on upward crossings only, so a threshold re-arms naturally after a reset. */
export function evaluateAlerts(prev: Snapshot | undefined, next: Snapshot, rules: AlertRules, now: Date): AlertEvent[] {
  if (next.status !== "ok") return [];
  if (rules.quietHours && inQuietHours(rules.quietHours, now)) return [];
  const out: AlertEvent[] = [];
  const thresholds = [...rules.thresholds].sort((a, b) => a - b);
  for (const w of next.windows ?? []) {
    const before = prev?.windows?.find((p) => p.id === w.id);
    const from = before?.usedPct ?? 0;
    for (const th of thresholds) {
      if (from < th && w.usedPct >= th) out.push({ kind: "threshold", accountId: next.accountId, windowId: w.id, threshold: th, usedPct: w.usedPct });
    }
    if (rules.onReset && before?.resetsAt && Date.parse(before.resetsAt) <= now.getTime() && w.usedPct < before.usedPct) {
      out.push({ kind: "reset", accountId: next.accountId, windowId: w.id });
    }
  }
  const floor = rules.balanceFloor;
  const b0 = prev?.balance, b1 = next.balance;
  if (floor && b0 && b1 && b0.currency === floor.currency && b1.currency === floor.currency && b0.amount >= floor.amount && b1.amount < floor.amount) {
    out.push({ kind: "balance", accountId: next.accountId, amount: { amount: b1.amount, currency: b1.currency } });
  }
  return out;
}

/** True on the day that is exactly `daysBefore` days ahead of the billing date (local calendar). */
export function billingDue(nextBillingDate: string | undefined, daysBefore: number, now: Date): boolean {
  if (!nextBillingDate) return false;
  const [y, m, d] = nextBillingDate.split("-").map(Number);
  const bill = new Date(y, m - 1, d).getTime();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  return Math.round((bill - today) / 86_400_000) === daysBefore;
}
