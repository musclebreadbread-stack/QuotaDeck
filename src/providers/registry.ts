import type { Money, ProviderKind, Snapshot } from "../core/types";
import type { AuthFetchRequestTs, AuthFetchResponseTs, AuthSourceTs, FetchOutcome } from "../core/bridge";

export interface AccountConfig {
  id: string;
  providerId: string;
  label?: string;
  auth: AuthSourceTs;
  /** auto: app session if present else CLI (Task 13) */
  authMode?: "auto" | "cli" | "app";
  enabled: boolean;
  subscription?: { plan: string; price: Money; cycle: "monthly" | "yearly"; billingDay: number; startMonth?: number };
  /** free-form provider settings (e.g. manual card url) */
  extra?: Record<string, unknown>;
}

export interface ParseCtx {
  now: Date;
  account: AccountConfig;
}

export interface ProviderDef {
  id: string;
  kind: ProviderKind;
  displayName: { ko: string; en: string };
  minIntervalSec: number;
  defaultAuth: AuthSourceTs;
  experimental?: boolean;
  /** Balance-only APIs: the app derives spend from balance history (estimated). */
  estimateSpendFromBalance?: boolean;
  /** Provider-specific locale keys for missing / expired credentials. */
  messages?: { noCredentials?: string; expired?: string };
  /** Requests to send; empty for manual providers. */
  request(account: AccountConfig): AuthFetchRequestTs[];
  /** Requests that depend on earlier responses (e.g. a project id). Return [] to stop. */
  followUp?(responses: AuthFetchResponseTs[], account: AccountConfig): AuthFetchRequestTs[];
  /** Called only when every response is 2xx. */
  parse(responses: AuthFetchResponseTs[], ctx: ParseCtx): Snapshot;
  /** Optional provider-specific mapping for non-2xx statuses. */
  httpError?(status: number, body: string, ctx: ParseCtx): Partial<Snapshot> | undefined;
}

const providers = new Map<string, ProviderDef>();

export function registerProvider(def: ProviderDef): void {
  providers.set(def.id, def);
}
export function getProvider(id: string): ProviderDef | undefined {
  return providers.get(id);
}
export function listProviders(): ProviderDef[] {
  return [...providers.values()];
}

function base(def: ProviderDef, ctx: ParseCtx): Pick<Snapshot, "providerId" | "accountId" | "fetchedAt"> {
  return { providerId: def.id, accountId: ctx.account.id, fetchedAt: ctx.now.toISOString() };
}

function outcomeError(def: ProviderDef, ctx: ParseCtx, out: FetchOutcome): Snapshot | undefined {
  if (!out.ok) {
    const k = out.err.kind;
    if (k === "NoCredentials" || k === "Expired") {
      const message = k === "Expired"
        ? def.messages?.expired ?? "error.expired"
        : def.messages?.noCredentials ?? "error.no_credentials";
      return { ...base(def, ctx), status: "auth_required", message };
    }
    if (k === "Network") return { ...base(def, ctx), status: "error", message: "error.network", transient: true };
    return { ...base(def, ctx), status: "error", message: k === "Malformed" ? "error.credentials_malformed" : "error.host_not_allowed" };
  }
  const { status, body } = out.res;
  if (status >= 200 && status < 300) return undefined;
  const custom = def.httpError?.(status, body, ctx);
  if (custom) return { ...base(def, ctx), status: "error", ...custom };
  if (status === 401) return { ...base(def, ctx), status: "auth_required", message: "error.unauthorized" };
  if (status === 429) return { ...base(def, ctx), status: "error", message: "error.rate_limited", transient: true };
  if (status >= 500) return { ...base(def, ctx), status: "error", message: "error.server", transient: true };
  return { ...base(def, ctx), status: "error", message: "error.http" };
}

/** Run one account through request -> authFetch -> (followUp) -> parse, mapping every failure to a Snapshot. */
export async function fetchAccount(
  def: ProviderDef,
  account: AccountConfig,
  authFetch: (r: AuthFetchRequestTs) => Promise<FetchOutcome>,
  now: () => Date = () => new Date(),
): Promise<Snapshot> {
  const ctx: ParseCtx = { now: now(), account };
  const responses: AuthFetchResponseTs[] = [];
  const unexpected = (): Snapshot => ({ ...base(def, ctx), status: "error", message: "error.unexpected_response" });

  const runAll = async (reqs: AuthFetchRequestTs[]): Promise<Snapshot | undefined> => {
    for (const r of reqs) {
      const out = await authFetch({ ...r, source: account.auth });
      const err = outcomeError(def, ctx, out);
      if (err && r.optional) {
        responses.push({ status: out.ok ? out.res.status : 0, body: "" });
        continue;
      }
      if (err) return err;
      if (out.ok) responses.push(out.res);
    }
    return undefined;
  };

  const first = await runAll(def.request(account));
  if (first) return first;
  if (def.followUp) {
    let more: AuthFetchRequestTs[];
    try {
      more = def.followUp(responses, account);
    } catch {
      return unexpected();
    }
    const second = await runAll(more);
    if (second) return second;
  }
  try {
    return def.parse(responses, ctx);
  } catch {
    return unexpected();
  }
}
