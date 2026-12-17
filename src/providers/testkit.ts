import { fetchAccount, type AccountConfig, type ProviderDef } from "./registry";
import type { FetchOutcome } from "../core/bridge";

export const NOW = new Date("2026-12-17T23:55:00Z");

export function acct(def: ProviderDef, extra: Partial<AccountConfig> = {}): AccountConfig {
  return { id: `${def.id}-1`, providerId: def.id, auth: def.defaultAuth, enabled: true, ...extra };
}

/** Run a provider against canned outcomes (one per request, last one repeats). */
export function runProvider(def: ProviderDef, outcomes: FetchOutcome[], extra: Partial<AccountConfig> = {}) {
  let i = 0;
  return fetchAccount(def, acct(def, extra), async () => outcomes[Math.min(i++, outcomes.length - 1)], () => NOW);
}

export const http = (status: number, body: unknown, account_hint?: string): FetchOutcome => ({
  ok: true,
  res: { status, body: typeof body === "string" ? body : JSON.stringify(body), account_hint },
});
