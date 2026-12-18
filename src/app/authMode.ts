import type { AuthSourceTs } from "../core/bridge";
import type { AccountConfig } from "../providers/registry";

const APP_LOGIN = new Set(["claude", "codex"]);

/** Credential sources to try, in order. "auto" prefers the app's own session and falls back to the CLI. */
export function authCandidates(a: AccountConfig): AuthSourceTs[] {
  if (!APP_LOGIN.has(a.providerId)) return [a.auth];
  const app: AuthSourceTs = { type: "app_oauth", provider: a.providerId, account: a.id };
  switch (a.authMode ?? "auto") {
    case "cli": return [a.auth];
    case "app": return [app];
    default: return [app, a.auth];
  }
}

export const supportsAppLogin = (providerId: string) => APP_LOGIN.has(providerId);
