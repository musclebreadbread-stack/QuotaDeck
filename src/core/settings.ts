import type { AccountConfig } from "../providers/registry";

export type Lang = "ko" | "en";

export interface Settings {
  language: Lang;
  currency: "KRW" | "USD";
  fx: { mode: "auto" | "fixed"; fixedUsdKrw?: number };
  refreshSec: number | "manual";
  autostart: boolean;
  accounts: AccountConfig[];
  cardOrder: string[];
  hiddenAccounts: string[];
  display: {
    theme: "dark" | "light" | "system";
    opacity: number; // 70..100
    alwaysOnTop: boolean;
    fontScale: number; // 100..150
    skipTaskbar: boolean;
    trayMode: "max_pct" | "icon";
  };
  alerts: {
    thresholds: [number, number] | number[];
    onReset: boolean;
    balanceFloor?: number; // in display currency
    billingDaysBefore: number;
    quietHours?: { from: string; to: string }; // "22:00"
  };
  advanced: {
    priceOverrides: Record<string, { input: number; output: number; cacheRead?: number; cacheWrite?: number }>;
    logRoots: { claude?: string; codex?: string; gemini?: string };
  };
  demo: boolean;
}

export const REFRESH_CHOICES = [60, 120, 300, 600, 900, "manual"] as const;

export function defaultSettings(osLang: string): Settings {
  const ko = osLang.toLowerCase().startsWith("ko");
  return {
    language: ko ? "ko" : "en",
    currency: ko ? "KRW" : "USD",
    fx: { mode: "auto" },
    refreshSec: 300,
    autostart: false,
    accounts: [],
    cardOrder: [],
    hiddenAccounts: [],
    display: { theme: "dark", opacity: 100, alwaysOnTop: false, fontScale: 100, skipTaskbar: false, trayMode: "max_pct" },
    alerts: { thresholds: [80, 95], onReset: false, billingDaysBefore: 3 },
    advanced: { priceOverrides: {}, logRoots: {} },
    demo: false,
  };
}

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? (T[K] extends unknown[] ? T[K] : DeepPartial<T[K]>) : T[K] };

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

export function mergeSettings(base: Settings, stored: DeepPartial<Settings> | undefined): Settings {
  const merge = (a: unknown, b: unknown): unknown => {
    if (!isPlainObject(a) || !isPlainObject(b)) return b === undefined ? a : b;
    const out: Record<string, unknown> = { ...a };
    for (const [k, v] of Object.entries(b)) out[k] = merge(a[k], v);
    return out;
  };
  return merge(base, stored ?? {}) as Settings;
}

/** Persistence via tauri-plugin-store (settings.json). */
export async function loadSettings(): Promise<Settings> {
  const { load } = await import("@tauri-apps/plugin-store");
  const store = await load("settings.json");
  const stored = (await store.get<DeepPartial<Settings>>("settings")) ?? undefined;
  return mergeSettings(defaultSettings(navigator.language), stored);
}

export async function saveSettings(s: Settings): Promise<void> {
  const { load } = await import("@tauri-apps/plugin-store");
  const store = await load("settings.json");
  await store.set("settings", s);
  await store.save();
}
