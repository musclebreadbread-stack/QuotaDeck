import type { ProviderDef } from "./registry";
import type { Money, Snapshot } from "../core/types";
import { num, obj, optNum, optObj, parseBody } from "./guard";

// Documented API: https://openrouter.ai/docs/api/reference/limits (verified live 2026-12-18)
const KEY_URL = "https://openrouter.ai/api/v1/key";
const CREDITS_URL = "https://openrouter.ai/api/v1/credits";
const usd = (amount: number): Money => ({ amount, currency: "USD" });

export const openrouterProvider: ProviderDef = {
  id: "openrouter",
  kind: "payg",
  displayName: { ko: "OpenRouter", en: "OpenRouter" },
  minIntervalSec: 120,
  defaultAuth: { type: "keyring", key: "openrouter:default" },
  messages: { noCredentials: "error.api_key_missing" },
  request: () => [
    { source: { type: "none" }, method: "GET", url: KEY_URL, headers: [["Authorization", "Bearer {{token}}"]] },
    // /credits officially needs a management key; regular keys often work too. Optional either way.
    { source: { type: "none" }, method: "GET", url: CREDITS_URL, headers: [["Authorization", "Bearer {{token}}"]], optional: true },
  ],
  httpError: (status) => (status === 401 || status === 403 ? { status: "auth_required", message: "error.api_key_invalid" } : undefined),
  parse([keyRes, creditsRes], { now, account }): Snapshot {
    const k = obj(obj(parseBody(keyRes.body)).data, "data");
    let balance: Snapshot["balance"];
    const c = creditsRes && creditsRes.status === 200 ? optObj(optObj(parseBody(creditsRes.body))?.data) : undefined;
    if (c) {
      const total = num(c.total_credits);
      balance = { ...usd(total - num(c.total_usage)), total };
    } else {
      const remaining = optNum(k.limit_remaining);
      const limit = optNum(k.limit);
      if (remaining !== undefined) balance = { ...usd(remaining), ...(limit !== undefined ? { total: limit } : {}) };
    }
    return {
      providerId: "openrouter", accountId: account.id, status: "ok", fetchedAt: now.toISOString(),
      balance,
      spend: { today: usd(num(k.usage_daily)), week: usd(num(k.usage_weekly)), month: usd(num(k.usage_monthly)) },
    };
  },
};
