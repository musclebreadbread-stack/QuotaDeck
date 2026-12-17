import type { ProviderDef } from "./registry";
import type { UsageWindow } from "../core/types";
import { computePace } from "../core/time";
import { BadShape, isoOrUndef, num, obj, optNum, optObj, parseBody } from "./guard";

// Documented API: https://docs.ollama.com/api/balance
const DAY = 86400;

function legacyWindow(id: string, raw: unknown, windowSec: number, now: Date): UsageWindow | undefined {
  const w = optObj(raw);
  if (!w) return undefined;
  const usedPct = 100 - num(w.remaining_percent);
  const resetsAt = isoOrUndef(w.resets_at);
  return { id, label: `window.${id}`, usedPct, resetsAt, windowSec, pace: resetsAt ? computePace(usedPct, resetsAt, windowSec, now) : undefined };
}

export const ollamaProvider: ProviderDef = {
  id: "ollama",
  kind: "payg",
  displayName: { ko: "Ollama Cloud", en: "Ollama Cloud" },
  minIntervalSec: 300,
  defaultAuth: { type: "keyring", key: "ollama:default" },
  estimateSpendFromBalance: true,
  messages: { noCredentials: "error.api_key_missing" },
  request: () => [{ source: { type: "none" }, method: "GET", url: "https://ollama.com/api/balance", headers: [["Authorization", "Bearer {{token}}"]] }],
  httpError: (status) => (status === 401 ? { status: "auth_required", message: "error.api_key_invalid" } : undefined),
  parse([res], { now, account }) {
    const body = obj(parseBody(res.body));
    const inc = optObj(body.included);
    const windows: UsageWindow[] = [];
    if (inc && optNum(inc.allowance_usd)) {
      const allowance = num(inc.allowance_usd);
      const usedPct = Math.round(Math.max(0, Math.min(100, (1 - num(inc.balance_usd) / allowance) * 100)) * 100) / 100;
      const period = optObj(inc.period);
      const from = period ? Date.parse(String(period.from)) : NaN;
      const until = isoOrUndef(period?.until);
      const windowSec = until && !Number.isNaN(from) ? (Date.parse(until) - from) / 1000 : 30 * DAY;
      windows.push({ id: "included", label: "window.included_monthly", usedPct, resetsAt: until, windowSec,
        pace: until ? computePace(usedPct, until, windowSec, now) : undefined });
    } else if (inc) {
      for (const w of [legacyWindow("session", inc.session, 5 * 3600, now), legacyWindow("weekly", inc.weekly, 7 * DAY, now)]) {
        if (w) windows.push(w);
      }
    }
    const purchased = optNum(optObj(body.purchased)?.balance_usd);
    if (windows.length === 0 && purchased === undefined) throw new BadShape("balance");
    return {
      providerId: "ollama", accountId: account.id, status: "ok", fetchedAt: now.toISOString(),
      windows: windows.length ? windows : undefined,
      balance: purchased !== undefined ? { amount: purchased, currency: "USD" } : undefined,
    };
  },
};
