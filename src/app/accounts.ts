import type { DetectedSourceTs } from "../core/bridge";
import type { Money, Snapshot } from "../core/types";
import type { AccountConfig } from "../providers/registry";
import { getProvider } from "../providers/registry";
import { monthlyCostOf } from "../core/money";
import { manualTemplates } from "../providers/manual";
import type { CardModel } from "../ui/model";

function providerFor(d: DetectedSourceTs): string | undefined {
  switch (d.source.type) {
    case "claude_cli": return "claude";
    case "codex_cli": return "codex";
    case "gemini_cli": return "gemini";
    case "opencode_cli": return d.source.entry === "opencode-go" ? "opencode-go" : d.source.entry === "openrouter" ? "openrouter" : undefined;
    default: return undefined;
  }
}

/** First run: one account per CLI login that exists (expired ones too — the card says how to fix it). */
export function accountsFromDetection(found: DetectedSourceTs[]): AccountConfig[] {
  const out: AccountConfig[] = [];
  for (const d of found) {
    const exists = d.ok || (d.error && d.error.kind !== "NoCredentials");
    const providerId = providerFor(d);
    if (!exists || !providerId) continue;
    out.push({ id: `${providerId}-1`, providerId, auth: d.source, enabled: true });
  }
  return out;
}

export function buildCards(
  accounts: AccountConfig[],
  snapshots: Record<string, Snapshot>,
  order: string[],
  hidden: string[],
  lang: "ko" | "en" = "ko",
): CardModel[] {
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i === -1 ? order.length + accounts.findIndex((a) => a.id === id) : i;
  };
  return accounts
    .filter((a) => a.enabled && !hidden.includes(a.id))
    .sort((a, b) => rank(a.id) - rank(b.id))
    .map((a) => {
      const def = getProvider(a.providerId);
      const tpl = a.providerId === "manual" ? manualTemplates.find((t) => t.id === a.extra?.template) : undefined;
      return {
        accountId: a.id,
        title: a.label ?? tpl?.name ?? def?.displayName[lang] ?? a.providerId,
        kind: def?.kind ?? "manual",
        snapshot: snapshots[a.id],
        url: (a.extra?.url as string | undefined) ?? tpl?.url,
      };
    });
}

export interface SpendItem {
  money: Money;
  estimated: boolean;
  kind: "subscription" | "payg";
}

/** Inputs for the monthly total: subscription prices + pay-as-you-go spend this month. */
export function spendItems(accounts: AccountConfig[], snapshots: Record<string, Snapshot>): SpendItem[] {
  const items: SpendItem[] = [];
  for (const a of accounts) {
    if (!a.enabled) continue;
    if (a.subscription) items.push({ money: monthlyCostOf(a.subscription), estimated: false, kind: "subscription" });
    const s = snapshots[a.id];
    const month = s?.spend?.month;
    if (month && getProvider(a.providerId)?.kind !== "subscription") {
      items.push({ money: month, estimated: !!s.estimated, kind: "payg" });
    }
  }
  return items;
}
