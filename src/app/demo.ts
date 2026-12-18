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
