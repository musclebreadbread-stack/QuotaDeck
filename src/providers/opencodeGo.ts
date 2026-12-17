import type { ProviderDef } from "./registry";
import type { UsageWindow } from "../core/types";
import { computePace } from "../core/time";
import { BadShape, isoOrUndef, num, obj, optObj, parseBody } from "./guard";

// Source: slkiser/opencode-quota src/lib/opencode-go.ts (OPENCODE_GO_USAGE_URL, window shape).
// Not verified against a live account (maintainer's Go subscription has ended) → experimental.
const URL = "https://opencode.ai/zen/go/v1/usage";
const WINDOWS = [
  { key: "rolling", id: "five_hour", label: "window.five_hour", sec: 5 * 3600 },
  { key: "weekly", id: "seven_day", label: "window.seven_day", sec: 7 * 86400 },
  { key: "monthly", id: "month", label: "window.month", sec: 30 * 86400 },
] as const;

export const opencodeGoProvider: ProviderDef = {
  id: "opencode-go",
  kind: "subscription",
  displayName: { ko: "OpenCode Go", en: "OpenCode Go" },
  minIntervalSec: 300,
  defaultAuth: { type: "opencode_cli", entry: "opencode-go" },
  experimental: true,
  messages: { noCredentials: "error.opencode_go_not_logged_in" },
  request: () => [{ source: { type: "none" }, method: "GET", url: URL, headers: [["Authorization", "Bearer {{token}}"], ["Accept", "application/json"]] }],
  httpError(status, body) {
    if (status === 401) return { status: "auth_required", message: "error.api_key_invalid" };
    if (status === 403) {
      try {
        const b = JSON.parse(body);
        if (b?.error?.type === "EntitlementError") return { status: "unsupported", message: "error.opencode_go_not_subscribed" };
      } catch { /* fall through */ }
    }
    return undefined;
  },
  parse([res], { now, account }) {
    const usage = optObj(obj(parseBody(res.body)).usage);
    if (!usage) throw new BadShape("usage");
    const windows: UsageWindow[] = WINDOWS.map(({ key, id, label, sec }) => {
      const w = obj(usage[key], key);
      if (w.status !== "ok" && w.status !== "rate-limited") throw new BadShape(`${key}.status`);
      const usedPct = w.status === "rate-limited" ? 100 : num(w.percent);
      const resetsAt = isoOrUndef(w.resetsAt);
      return { id, label, usedPct, resetsAt, windowSec: sec, pace: resetsAt ? computePace(usedPct, resetsAt, sec, now) : undefined };
    });
    return {
      providerId: "opencode-go", accountId: account.id, status: "ok", fetchedAt: now.toISOString(),
      plan: "OpenCode Go", windows, experimental: true,
    };
  },
};
