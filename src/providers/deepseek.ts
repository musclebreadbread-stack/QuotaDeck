import type { ProviderDef } from "./registry";
import { arr, BadShape, num, obj, optStr, parseBody } from "./guard";

// Documented API: https://api-docs.deepseek.com/api/get-user-balance
export const deepseekProvider: ProviderDef = {
  id: "deepseek",
  kind: "payg",
  displayName: { ko: "DeepSeek", en: "DeepSeek" },
  minIntervalSec: 300,
  defaultAuth: { type: "keyring", key: "deepseek:default" },
  estimateSpendFromBalance: true,
  messages: { noCredentials: "error.api_key_missing" },
  request: () => [{
    source: { type: "none" }, method: "GET", url: "https://api.deepseek.com/user/balance",
    headers: [["Authorization", "Bearer {{token}}"], ["Accept", "application/json"]],
  }],
  httpError: (status) => (status === 401 ? { status: "auth_required", message: "error.api_key_invalid" } : undefined),
  parse([res], { now, account }) {
    const infos = arr(obj(parseBody(res.body)).balance_infos);
    if (infos.length === 0) throw new BadShape("balance_infos");
    const first = obj(infos[0]);
    return {
      providerId: "deepseek", accountId: account.id, status: "ok", fetchedAt: now.toISOString(),
      balance: { amount: num(first.total_balance), currency: optStr(first.currency) ?? "USD" },
    };
  },
};
