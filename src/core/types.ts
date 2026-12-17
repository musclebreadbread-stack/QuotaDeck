export type ProviderKind = "subscription" | "payg" | "manual";
export type Status = "ok" | "stale" | "auth_required" | "error" | "unsupported";
/** ahead = burning faster than the window elapses */
export type Pace = "ahead" | "ok" | "behind";
/** A key into src/locales/*.json */
export type LocalizedKey = string;

export interface UsageWindow {
  id: string;
  label: LocalizedKey;
  /** interpolated into the label, e.g. a model name */
  labelArg?: string;
  usedPct: number;
  resetsAt?: string;
  windowSec?: number;
  pace?: Pace;
}

/** amount in `currency` (ISO 4217) */
export interface Money {
  amount: number;
  currency: string;
}

export interface Snapshot {
  providerId: string;
  accountId: string;
  status: Status;
  fetchedAt: string;
  plan?: string;
  windows?: UsageWindow[];
  balance?: Money & { total?: number };
  spend?: { today?: Money; week?: Money; month?: Money };
  estimated?: boolean;
  message?: LocalizedKey;
  /** manual / subscription billing info */
  nextBillingDate?: string;
  monthlyCost?: Money;
  /** 429 / 5xx / network: the scheduler backs off and keeps showing the last good data */
  transient?: boolean;
  experimental?: boolean;
}
