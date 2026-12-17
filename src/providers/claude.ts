import type { ProviderDef } from "./registry";
import type { UsageWindow } from "../core/types";
import { computePace } from "../core/time";
import { arr, BadShape, isoOrUndef, num, obj, optNum, optObj, optStr, parseBody, pct, titleCase } from "./guard";

// Same endpoint Claude Code's /usage uses. Verified against a live response 2026-12-18.
export const CLAUDE_USAGE_URL = "https://api.anthropic.com/api/oauth/usage";
const BETA_HEADER = "oauth-2025-04-20";
const FIVE_H = 5 * 3600;
const WEEK = 7 * 86400;

function windowFrom(id: string, label: string, raw: unknown, windowSec: number, now: Date): UsageWindow | undefined {
  const w = optObj(raw);
  if (!w) return undefined;
  const usedPct = pct(w.utilization_precise ?? w.utilization, id);
  const resetsAt = isoOrUndef(w.resets_at);
  return { id, label, usedPct, resetsAt, windowSec, pace: resetsAt ? computePace(usedPct, resetsAt, windowSec, now) : undefined };
}

export const claudeProvider: ProviderDef = {
  id: "claude",
  kind: "subscription",
  displayName: { ko: "Claude", en: "Claude" },
  minIntervalSec: 300,
  defaultAuth: { type: "claude_cli" },
  messages: { noCredentials: "error.claude_not_logged_in", expired: "error.claude_relogin" },
  request: () => [{
    source: { type: "none" },
    method: "GET",
    url: CLAUDE_USAGE_URL,
    headers: [["Authorization", "Bearer {{token}}"], ["anthropic-beta", BETA_HEADER]],
  }],
  httpError: (status) => (status === 401 || status === 403 ? { status: "auth_required", message: "error.claude_relogin" } : undefined),
  parse([res], { now, account }) {
    const body = obj(parseBody(res.body));
    if (!("five_hour" in body) && !("seven_day" in body)) throw new BadShape("no windows");
    const windows: UsageWindow[] = [];
    const five = windowFrom("five_hour", "window.five_hour", body.five_hour, FIVE_H, now);
    const week = windowFrom("seven_day", "window.seven_day", body.seven_day, WEEK, now);
    if (five) windows.push(five);
    if (week) windows.push(week);
    for (const l of arr(body.limits)) {
      const lim = optObj(l);
      if (!lim || lim.kind !== "weekly_scoped") continue;
      const model = optStr(optObj(optObj(lim.scope)?.model)?.display_name);
      if (!model) continue;
      const usedPct = pct(lim.percent_precise ?? lim.percent);
      const resetsAt = isoOrUndef(lim.resets_at);
      windows.push({
        id: `weekly:${optStr(lim.scope_key) ?? model.toLowerCase()}`, label: "window.weekly_model", labelArg: model,
        usedPct, resetsAt, windowSec: WEEK, pace: resetsAt ? computePace(usedPct, resetsAt, WEEK, now) : undefined,
      });
    }
    if (windows.length === 0) throw new BadShape("empty");
    const extra = optObj(body.extra_usage);
    const spentMinor = extra?.is_enabled ? optNum(extra.used_credits) : undefined;
    const hint = res.account_hint ?? undefined;
    return {
      providerId: "claude", accountId: account.id, status: "ok", fetchedAt: now.toISOString(),
      plan: hint ? `Claude ${titleCase(hint)}` : undefined,
      windows,
      spend: spentMinor !== undefined
        ? { month: { amount: num(spentMinor) / 100, currency: optStr(extra?.currency) ?? "USD" } }
        : undefined,
    };
  },
};
