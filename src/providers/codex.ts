import type { ProviderDef } from "./registry";
import type { Snapshot, UsageWindow } from "../core/types";
import { computePace } from "../core/time";
import { BadShape, isoOrUndef, num, obj, optNum, optObj, optStr, parseBody, pct, titleCase } from "./guard";

// ChatGPT-plan Codex limits. Verified against a live response 2026-12-18.
export const CODEX_USAGE_URL = "https://chatgpt.com/backend-api/wham/usage";

function idFor(sec: number): { id: string; label: string } {
  if (sec <= 6 * 3600) return { id: "five_hour", label: "window.five_hour" };
  if (sec <= 8 * 86400) return { id: "seven_day", label: "window.seven_day" };
  return { id: `window_${sec}`, label: "window.other" };
}

function toWindow(raw: unknown, now: Date): UsageWindow | undefined {
  const w = optObj(raw);
  if (!w) return undefined;
  const windowSec = num(w.limit_window_seconds, "limit_window_seconds");
  const usedPct = pct(w.used_percent, "used_percent");
  const resetsAt = isoOrUndef(w.reset_at);
  return { ...idFor(windowSec), usedPct, resetsAt, windowSec, pace: resetsAt ? computePace(usedPct, resetsAt, windowSec, now) : undefined };
}

export const codexProvider: ProviderDef = {
  id: "codex",
  kind: "subscription",
  displayName: { ko: "Codex (ChatGPT)", en: "Codex (ChatGPT)" },
  minIntervalSec: 300,
  defaultAuth: { type: "codex_cli" },
  messages: { noCredentials: "error.codex_not_logged_in", expired: "error.codex_relogin" },
  request: () => [{
    source: { type: "none" },
    method: "GET",
    url: CODEX_USAGE_URL,
    headers: [["Authorization", "Bearer {{token}}"], ["ChatGPT-Account-Id", "{{account_id}}"]],
  }],
  httpError: (status) => (status === 401 || status === 403 ? { status: "auth_required", message: "error.codex_relogin" } : undefined),
  parse([res], { now, account }): Snapshot {
    const body = obj(parseBody(res.body));
    const rl = optObj(body.rate_limit);
    if (!rl) throw new BadShape("rate_limit");
    const windows = [toWindow(rl.primary_window, now), toWindow(rl.secondary_window, now)].filter((w): w is UsageWindow => !!w);
    if (windows.length === 0) throw new BadShape("no windows");
    const credits = optObj(body.credits);
    const bal = credits?.has_credits ? optNum(credits.balance) : undefined;
    const plan = optStr(body.plan_type);
    return {
      providerId: "codex", accountId: account.id, status: "ok", fetchedAt: now.toISOString(),
      plan: plan ? `ChatGPT ${titleCase(plan)}` : undefined,
      windows,
      balance: bal !== undefined ? { amount: bal, currency: "USD" } : undefined,
    };
  },
};
