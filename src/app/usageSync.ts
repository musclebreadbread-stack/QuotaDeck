import { invoke } from "@tauri-apps/api/core";
import type { Db } from "../core/db";
import { dailyTotals, ingestEvents, modelCosts, type UsageEventTs } from "../usage/tokens";
import { getProvider } from "../providers/registry";
import i18n from "../i18n";
import { useApp } from "./store";
import type { TrendSeries } from "../ui/panels/LimitTrend";

interface FileState { offset: number; size: number; model?: string | null }
interface ScanResult { events: UsageEventTs[]; offsets: Record<string, FileState>; more: boolean }

let running = false;

/** Pull new log lines (in 20k-event slices), store them, then recompute the L-view panels. */
export async function syncUsage(db: Db): Promise<void> {
  if (running) return;
  running = true;
  try {
    const rows = await db.drv.select<{ path: string; offset: number; size: number; model: string | null }>("SELECT * FROM log_offsets");
    const offsets: Record<string, FileState> = Object.fromEntries(rows.map((r) => [r.path, { offset: Number(r.offset), size: Number(r.size), model: r.model }]));
    const roots = useApp.getState().settings.advanced.logRoots;
    for (let round = 0; round < 50; round++) {
      const r = await invoke<ScanResult>("scan_logs", { offsets, roots, maxEvents: 20_000 });
      await ingestEvents(db, r.events);
      for (const [path, st] of Object.entries(r.offsets)) {
        await db.drv.execute("INSERT OR REPLACE INTO log_offsets (path, offset, size, model) VALUES ($1, $2, $3, $4)", [path, st.offset, st.size, st.model ?? null]);
        offsets[path] = st;
      }
      if (!r.more) break;
    }
    await refreshPanels(db);
  } finally {
    running = false;
  }
}

export async function refreshPanels(db: Db): Promise<void> {
  const now = new Date();
  const { settings, snapshots } = useApp.getState();
  const days = await dailyTotals(db, 7, now);
  const costs = await modelCosts(db, 30, 5, now, settings.advanced.priceOverrides);
  const since = new Date(now.getTime() - 24 * 3600_000).toISOString();
  const trend: TrendSeries[] = [];
  for (const a of settings.accounts) {
    if (getProvider(a.providerId)?.kind !== "subscription") continue;
    const top = snapshots[a.id]?.windows?.[0];
    if (!top) continue;
    const hist = (await db.limitHistory(a.id, since)).filter((h) => h.window_id === top.id);
    if (hist.length < 2) continue;
    const name = a.label ?? getProvider(a.providerId)?.displayName[settings.language] ?? a.providerId;
    trend.push({ label: `${name} ${i18n.t(top.label, { arg: top.labelArg })}`, points: hist.map((h) => ({ t: Date.parse(h.ts), v: h.used_pct })) });
  }
  useApp.getState().setUsage({ days, costs, trend });
}
