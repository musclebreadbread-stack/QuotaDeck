import type { ProviderDef } from "./registry";
import type { Snapshot, UsageWindow } from "../core/types";
import { computePace } from "../core/time";
import { arr, BadShape, isoOrUndef, num, obj, optObj, optStr, parseBody } from "./guard";

// Gemini Code Assist (Gemini CLI) quota. See docs/notes/gemini-403.md.
const BASE = "https://cloudcode-pa.googleapis.com/v1internal";
const DAY = 86400;
const LOAD_BODY = JSON.stringify({ metadata: { ideType: "IDE_UNSPECIFIED", platform: "PLATFORM_UNSPECIFIED", pluginType: "GEMINI" } });
const JSON_HEADERS: [string, string][] = [["Authorization", "Bearer {{token}}"], ["Content-Type", "application/json"]];

function projectOf(loadBody: string): string | undefined {
  const b = optObj(parseBody(loadBody));
  const p = b?.cloudaicompanionProject;
  return typeof p === "string" ? p : optStr(optObj(p)?.id);
}

function familyLabel(modelId: string): string {
  const m = modelId.replace(/^gemini-[\d.]+-?/, "");
  return m.split("-").filter(Boolean).map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join(" ") || modelId;
}

export const geminiProvider: ProviderDef = {
  id: "gemini",
  kind: "subscription",
  displayName: { ko: "Gemini CLI", en: "Gemini CLI" },
  minIntervalSec: 600,
  defaultAuth: { type: "gemini_cli" },
  messages: { noCredentials: "error.gemini_not_logged_in", expired: "error.gemini_relogin" },
  request: () => [{ source: { type: "none" }, method: "POST", url: `${BASE}:loadCodeAssist`, headers: JSON_HEADERS, body: LOAD_BODY }],
  followUp(responses) {
    const project = projectOf(responses[0].body);
    if (!project) return [];
    return [{
      source: { type: "none" }, method: "POST", url: `${BASE}:retrieveUserQuota`,
      headers: JSON_HEADERS, body: JSON.stringify({ project }),
    }];
  },
  httpError: (status) => (status === 403 ? { status: "error", message: "error.gemini_forbidden" } : undefined),
  parse(responses, { now, account }): Snapshot {
    const base = { providerId: "gemini", accountId: account.id, fetchedAt: now.toISOString() };
    const load = obj(parseBody(responses[0].body));
    if (responses.length < 2) {
      const unsupported = arr(load.ineligibleTiers).some((t) => optObj(t)?.reasonCode === "UNSUPPORTED_CLIENT");
      return { ...base, status: unsupported ? "unsupported" : "error", message: unsupported ? "error.gemini_unsupported_client" : "error.gemini_no_project" };
    }
    const quota = obj(parseBody(responses[1].body));
    const windows: UsageWindow[] = [];
    for (const raw of arr(quota.buckets)) {
      const b = obj(raw);
      const modelId = optStr(b.modelId);
      if (!modelId) continue;
      const usedPct = Math.max(0, Math.min(100, (1 - num(b.remainingFraction, "remainingFraction")) * 100));
      const resetsAt = isoOrUndef(b.resetTime);
      windows.push({
        id: `model:${modelId}`, label: "window.daily_model", labelArg: familyLabel(modelId),
        usedPct, resetsAt, windowSec: DAY, pace: resetsAt ? computePace(usedPct, resetsAt, DAY, now) : undefined,
      });
    }
    if (windows.length === 0) throw new BadShape("no buckets");
    const tier = optStr(optObj(load.currentTier)?.name);
    return { ...base, status: "ok", plan: tier, windows };
  },
};
