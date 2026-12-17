/** Estimate spend from balance history: every decrease counts, increases are top-ups. Local-time buckets. */
export function estimateSpend(
  history: { ts: string; amount: number }[],
  now: Date,
): { today: number; week: number; month: number } {
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dow = (now.getDay() + 6) % 7; // Monday = 0
  const startOfWeek = startOfDay - dow * 86_400_000;
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
  const out = { today: 0, week: 0, month: 0 };
  const sorted = [...history].sort((a, b) => Date.parse(a.ts) - Date.parse(b.ts));
  for (let i = 1; i < sorted.length; i++) {
    const drop = sorted[i - 1].amount - sorted[i].amount;
    if (drop <= 0) continue;
    const t = Date.parse(sorted[i].ts);
    if (t >= startOfMonth) out.month += drop;
    if (t >= startOfWeek) out.week += drop;
    if (t >= startOfDay) out.today += drop;
  }
  const r = (n: number) => Math.round(n * 1e6) / 1e6;
  return { today: r(out.today), week: r(out.week), month: r(out.month) };
}
