import type { Snapshot } from "../core/types";
import type { AccountConfig } from "../providers/registry";

/** Synthetic data for screenshots and first look (Settings → Advanced → Demo mode, or ?demo=1). */
export function demoData(now: Date): { accounts: AccountConfig[]; snapshots: Record<string, Snapshot> } {
  const at = (h: number) => new Date(now.getTime() + h * 3600_000).toISOString();
  const f = now.toISOString();
  const accounts: AccountConfig[] = [
    { id: "claude-1", providerId: "claude", auth: { type: "none" }, enabled: true,
      subscription: { plan: "Max", price: { amount: 100, currency: "USD" }, cycle: "monthly", billingDay: 3 } },
    { id: "codex-1", providerId: "codex", auth: { type: "none" }, enabled: true,
      subscription: { plan: "Plus", price: { amount: 20, currency: "USD" }, cycle: "monthly", billingDay: 12 } },
    { id: "openrouter-1", providerId: "openrouter", auth: { type: "none" }, enabled: true },
    { id: "gemini-1", providerId: "gemini", auth: { type: "none" }, enabled: true },
    { id: "manual-gemini", providerId: "manual", auth: { type: "none" }, enabled: true, label: "Gemini",
      subscription: { plan: "Google AI Pro", price: { amount: 29000, currency: "KRW" }, cycle: "monthly", billingDay: 28 },
      extra: { template: "gemini-app" } },
  ];
  const snapshots: Record<string, Snapshot> = {
    "claude-1": { providerId: "claude", accountId: "claude-1", status: "ok", fetchedAt: f, plan: "Claude Max",
      windows: [
        { id: "five_hour", label: "window.five_hour", usedPct: 82, resetsAt: at(1.3), windowSec: 18000, pace: "ahead" },
        { id: "seven_day", label: "window.seven_day", usedPct: 41, resetsAt: at(80), windowSec: 604800, pace: "ok" },
        { id: "weekly:opus", label: "window.weekly_model", labelArg: "Opus", usedPct: 23, resetsAt: at(80), windowSec: 604800 },
      ] },
    "codex-1": { providerId: "codex", accountId: "codex-1", status: "ok", fetchedAt: f, plan: "ChatGPT Plus",
      windows: [
        { id: "five_hour", label: "window.five_hour", usedPct: 12, resetsAt: at(3.6), windowSec: 18000 },
        { id: "seven_day", label: "window.seven_day", usedPct: 97, resetsAt: at(30), windowSec: 604800 },
      ] },
    "openrouter-1": { providerId: "openrouter", accountId: "openrouter-1", status: "ok", fetchedAt: f,
      balance: { amount: 18.4, currency: "USD", total: 30 },
      spend: { today: { amount: 0.42, currency: "USD" }, week: { amount: 2.1, currency: "USD" }, month: { amount: 6.2, currency: "USD" } } },
    "gemini-1": { providerId: "gemini", accountId: "gemini-1", status: "unsupported", fetchedAt: f, message: "error.gemini_unsupported_client" },
    "manual-gemini": { providerId: "manual", accountId: "manual-gemini", status: "ok", fetchedAt: f, plan: "Google AI Pro",
      monthlyCost: { amount: 29000, currency: "KRW" }, nextBillingDate: "2026-12-28" },
  };
  return { accounts, snapshots };
}

/** Synthetic L-view panels for demo mode. */
export function demoUsage(now: Date) {
  const day = (i: number) => {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const shape = [0.4, 0.7, 0.55, 1, 0.3, 0.85, 0.6];
  const days = shape.map((k, i) => ({ day: day(6 - i), claude: Math.round(k * 9e6), codex: Math.round((1 - k / 2) * 3e6), gemini: 0 }));
  const costs = [
    { model: "claude-opus-5-5", tokens: 41_200_000, costUsd: 38.4 },
    { model: "claude-sonnet-5-5", tokens: 18_900_000, costUsd: 9.1 },
    { model: "gpt-6.1-sol", tokens: 12_300_000, costUsd: 6.7 },
    { model: "claude-fable-5-2", tokens: 900_000, costUsd: null },
  ];
  const t0 = now.getTime() - 24 * 3600_000;
  const pts = (f: (x: number) => number) => Array.from({ length: 25 }, (_, h) => ({ t: t0 + h * 3600_000, v: Math.max(0, Math.min(100, f(h))) }));
  const trend = [
    { label: "Claude 5시간", points: pts((h) => ((h * 13) % 60) + (h > 18 ? 25 : 5)) },
    { label: "Codex 주간", points: pts((h) => 85 + h * 0.5) },
  ];
  return { days, costs, trend };
}
