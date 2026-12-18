/** USD per 1M tokens, standard tier, short context. cacheWrite = 5-minute write rate. */
export interface Price {
  input: number;
  output: number;
  cacheRead?: number;
  cacheWrite?: number;
}

// Sources (checked 2026-12-18): platform.claude.com/docs/about-claude/pricing,
// developers.openai.com/api/docs/pricing. Models whose rates could not be verified are left out
// on purpose: they show "no price" instead of a guessed cost. Users can add them in Settings → Advanced.
export const BUILTIN_PRICES: Record<string, Price> = {
  "claude-opus-5-5": { input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  "claude-sonnet-5-5": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
  "claude-fable-5-1": { input: 10, output: 50, cacheRead: 0.25, cacheWrite: 12.5 },
  "gpt-6-astra": { input: 10, output: 50, cacheRead: 1, cacheWrite: 12.5 },
  "gpt-6.1-sol": { input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  "gpt-6.1-terra": { input: 1, output: 5, cacheRead: 0.05, cacheWrite: 1.25 },
  "gpt-6-luna": { input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
};

/** Longest-prefix match so dated ids ("claude-opus-5-5-20260922") resolve. Overrides win. */
export function priceFor(model: string, overrides: Record<string, Price> = {}): Price | undefined {
  const table = { ...BUILTIN_PRICES, ...overrides };
  if (table[model]) return table[model];
  let best: string | undefined;
  for (const k of Object.keys(table)) if (model.startsWith(k) && (!best || k.length > best.length)) best = k;
  return best ? table[best] : undefined;
}

export function costUsd(t: { input: number; output: number; cache_read: number; cache_write: number }, p: Price): number {
  const c = (t.input * p.input + t.output * p.output + t.cache_read * (p.cacheRead ?? p.input) + t.cache_write * (p.cacheWrite ?? p.input)) / 1_000_000;
  return Math.round(c * 1e6) / 1e6;
}
