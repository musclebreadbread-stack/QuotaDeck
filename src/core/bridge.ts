import { invoke } from "@tauri-apps/api/core";

/** Mirrors Rust `auth::AuthSource` (serde tag = "type"). */
export type AuthSourceTs =
  | { type: "claude_cli"; config_dir?: string | null }
  | { type: "codex_cli" }
  | { type: "gemini_cli" }
  | { type: "opencode_cli"; entry: string }
  | { type: "keyring"; key: string }
  | { type: "app_oauth"; provider: string; account: string }
  | { type: "none" };

export interface AuthFetchRequestTs {
  source: AuthSourceTs;
  method: "GET" | "POST";
  url: string;
  headers?: [string, string][];
  body?: string;
  /** TS-only: a failure is recorded as {status, body:""} instead of failing the snapshot */
  optional?: boolean;
}

export interface AuthFetchResponseTs {
  status: number;
  body: string;
  account_hint?: string | null;
}

/** Mirrors Rust `auth::FetchError` (tag = "kind"). */
export type FetchErrorTs =
  | { kind: "NoCredentials" }
  | { kind: "Expired" }
  | { kind: "HostNotAllowed" }
  | { kind: "Network"; detail: string }
  | { kind: "Malformed" };

export interface DetectedSourceTs {
  source: AuthSourceTs;
  ok: boolean;
  error?: FetchErrorTs | null;
  account_hint?: string | null;
}

/** Result of one provider request: either an HTTP response or a credential/transport error. */
export type FetchOutcome = { ok: true; res: AuthFetchResponseTs } | { ok: false; err: FetchErrorTs };

export async function authFetch(req: AuthFetchRequestTs): Promise<FetchOutcome> {
  try {
    const res = await invoke<AuthFetchResponseTs>("auth_fetch", { req: { headers: [], ...req } });
    return { ok: true, res };
  } catch (e) {
    const err = (e && typeof e === "object" && "kind" in e ? e : { kind: "Network", detail: String(e) }) as FetchErrorTs;
    return { ok: false, err };
  }
}

export const detectSources = () => invoke<DetectedSourceTs[]>("detect_sources");
export const secretSet = (key: string, value: string) => invoke<void>("secret_set", { key, value });
export const secretDelete = (key: string) => invoke<void>("secret_delete", { key });
export const secretHas = (key: string) => invoke<boolean>("secret_has", { key });
