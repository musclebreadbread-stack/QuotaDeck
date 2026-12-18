import type { FxRates } from "./money";

export interface FxCache {
  at: string;
  rates: FxRates;
}

interface Deps {
  fetchRates: () => Promise<Record<string, number>>;
  cache: { get(): Promise<FxCache | undefined>; set(c: FxCache): Promise<void> };
  now: Date;
  mode?: "auto" | "fixed";
  fixedUsdKrw?: number;
}

const DAY = 86_400_000;

/** Daily-cached USD-based rates: fresh fetch → cache (any age) → fixed USD/KRW → null. */
export async function resolveFx(d: Deps): Promise<FxRates | null> {
  const fixed = d.fixedUsdKrw ? { USD: 1, KRW: d.fixedUsdKrw } : null;
  if (d.mode === "fixed") return fixed;
  const cached = await d.cache.get().catch(() => undefined);
  if (cached && d.now.getTime() - Date.parse(cached.at) < DAY) return cached.rates;
  try {
    const rates = { USD: 1, ...(await d.fetchRates()) };
    await d.cache.set({ at: d.now.toISOString(), rates }).catch(() => undefined);
    return rates;
  } catch {
    return cached?.rates ?? fixed;
  }
}

/** ECB reference rates via frankfurter (free, no key). */
export async function fetchFrankfurter(): Promise<Record<string, number>> {
  const { fetch } = await import("@tauri-apps/plugin-http");
  const res = await fetch("https://api.frankfurter.dev/v1/latest?base=USD");
  if (!res.ok) throw new Error(`fx ${res.status}`);
  const body = (await res.json()) as { rates?: Record<string, number> };
  if (!body.rates) throw new Error("fx shape");
  return body.rates;
}
