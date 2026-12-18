import type { Money } from "./types";
import type { AccountConfig } from "../providers/registry";

/** Rates relative to USD (USD = 1). */
export type FxRates = Record<string, number>;

const pad = (n: number) => String(n).padStart(2, "0");
const lastDay = (y: number, m0: number) => new Date(y, m0 + 1, 0).getDate();
const ymd = (y: number, m0: number, d: number) => `${y}-${pad(m0 + 1)}-${pad(d)}`;

/** Next billing date (local calendar) on or after today. startMonth is 1-12 (yearly only). */
export function nextBillingDate(billingDay: number, cycle: "monthly" | "yearly", startMonth: number, now: Date): string {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const at = (y: number, m0: number) => {
    const d = Math.min(billingDay, lastDay(y, m0));
    return { t: new Date(y, m0, d).getTime(), s: ymd(y, m0, d) };
  };
  if (cycle === "monthly") {
    const cur = at(now.getFullYear(), now.getMonth());
    if (cur.t >= today) return cur.s;
    const nm = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    return at(nm.getFullYear(), nm.getMonth()).s;
  }
  const cur = at(now.getFullYear(), startMonth - 1);
  return cur.t >= today ? cur.s : at(now.getFullYear() + 1, startMonth - 1).s;
}

export function monthlyCostOf(sub: NonNullable<AccountConfig["subscription"]>): Money {
  const amount = sub.cycle === "yearly" ? sub.price.amount / 12 : sub.price.amount;
  return { amount: Math.round(amount * 100) / 100, currency: sub.price.currency };
}

/** Convert via USD; undefined when a rate is missing. */
export function convert(m: Money, to: string, fx: FxRates): number | undefined {
  if (m.currency === to) return m.amount;
  const from = fx[m.currency];
  const dest = fx[to];
  if (!from || !dest) return undefined;
  return Math.round((m.amount / from) * dest * 100) / 100;
}

export interface MonthlyTotal {
  total?: Money;
  byCurrency: Money[];
  partialEstimate: boolean;
  fxMissing: boolean;
}

export function monthlyTotal(items: { money: Money; estimated: boolean }[], display: string, fx: FxRates | null): MonthlyTotal {
  const byCur = new Map<string, number>();
  for (const { money } of items) byCur.set(money.currency, (byCur.get(money.currency) ?? 0) + money.amount);
  const byCurrency = [...byCur].map(([currency, amount]) => ({ currency, amount: Math.round(amount * 100) / 100 }));
  const partialEstimate = items.some((i) => i.estimated);
  if (!fx) return { byCurrency, partialEstimate, fxMissing: true };
  let sum = 0;
  for (const m of byCurrency) {
    const v = convert(m, display, fx);
    if (v === undefined) return { byCurrency, partialEstimate, fxMissing: true };
    sum += v;
  }
  return { total: { amount: Math.round(sum * 100) / 100, currency: display }, byCurrency, partialEstimate, fxMissing: false };
}
