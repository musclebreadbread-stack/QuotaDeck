import type { ProviderDef } from "./registry";
import { monthlyCostOf, nextBillingDate } from "../core/money";

/** Subscriptions whose usage cannot be read: tracked by plan, price and billing date. */
export const manualProvider: ProviderDef = {
  id: "manual",
  kind: "manual",
  displayName: { ko: "수동 구독", en: "Manual subscription" },
  minIntervalSec: 3600,
  defaultAuth: { type: "none" },
  request: () => [],
  parse(_res, { now, account }) {
    const sub = account.subscription;
    return {
      providerId: "manual", accountId: account.id, status: "ok", fetchedAt: now.toISOString(),
      plan: sub?.plan,
      monthlyCost: sub ? monthlyCostOf(sub) : undefined,
      nextBillingDate: sub ? nextBillingDate(sub.billingDay, sub.cycle, sub.startMonth ?? now.getMonth() + 1, now) : undefined,
    };
  },
};

export interface ManualTemplate {
  id: string;
  name: string;
  plan: string;
  /** Official page where the user can see usage or limits. */
  url: string;
}

export const manualTemplates: ManualTemplate[] = [
  { id: "chatgpt", name: "ChatGPT", plan: "Plus", url: "https://chatgpt.com/#settings" },
  { id: "gemini-app", name: "Gemini", plan: "Google AI Pro", url: "https://gemini.google.com/app" },
  { id: "claude", name: "Claude", plan: "Pro", url: "https://claude.ai/settings/usage" },
  { id: "perplexity", name: "Perplexity", plan: "Pro", url: "https://www.perplexity.ai/settings/account" },
  { id: "cursor", name: "Cursor", plan: "Pro", url: "https://cursor.com/dashboard" },
  { id: "copilot", name: "GitHub Copilot", plan: "Pro", url: "https://github.com/settings/copilot" },
  { id: "opencode-go", name: "OpenCode Go", plan: "Go", url: "https://opencode.ai/console" },
];
