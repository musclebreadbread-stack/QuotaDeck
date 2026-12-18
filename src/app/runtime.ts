import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { authFetch, detectSources } from "../core/bridge";
import { createScheduler, type Scheduler } from "../core/scheduler";
import { createDb, type Db, type SqlDriver } from "../core/db";
import { defaultSettings, loadSettings, saveSettings, type Settings } from "../core/settings";
import { fetchFrankfurter, resolveFx, type FxCache } from "../core/fx";
import { estimateSpend } from "../usage/balanceDelta";
import { fetchAccount, getProvider, type AccountConfig } from "../providers/registry";
import { registerAll } from "../providers";
import { accountsFromDetection } from "./accounts";
import { demoData, demoUsage } from "./demo";
import { syncUsage } from "./usageSync";
import { authCandidates } from "./authMode";
import { baselineFor, type LastWindows } from "./baseline";
import { applyWindowSettings, checkBilling, onSnapshotAlerts, updateTray } from "./effects";
import { useApp } from "./store";
import { setupI18n } from "../i18n";
import type { Snapshot } from "../core/types";

let scheduler: Scheduler | undefined;
let db: Db | undefined;
/** Last stored window usage, read once at launch before any new snapshot is saved. */
let baseline: LastWindows = {};

async function openDb(): Promise<Db> {
  const { default: Database } = await import("@tauri-apps/plugin-sql");
  const conn = await Database.load("sqlite:quotadeck.db");
  const drv: SqlDriver = {
    execute: async (sql, params = []) => { await conn.execute(sql, params); },
    select: (sql, params = []) => conn.select(sql, params),
  };
  const d = createDb(drv);
  await d.migrate();
  await d.prune(new Date());
  return d;
}

async function withEstimatedSpend(a: AccountConfig, s: Snapshot): Promise<Snapshot> {
  if (!db || s.status !== "ok" || !s.balance || !getProvider(a.providerId)?.estimateSpendFromBalance) return s;
  const now = new Date();
  const since = new Date(now.getFullYear(), now.getMonth(), 1);
  since.setDate(since.getDate() - 7); // a week of slack so the first decrease of the month is seen
  const hist = await db.balanceHistory(a.id, since.toISOString());
  const e = estimateSpend([...hist, { ts: s.fetchedAt, amount: s.balance.amount }], now);
  const cur = s.balance.currency;
  return { ...s, estimated: true, spend: { today: { amount: e.today, currency: cur }, week: { amount: e.week, currency: cur }, month: { amount: e.month, currency: cur } } };
}

async function fetchOne(a: AccountConfig): Promise<Snapshot> {
  const def = getProvider(a.providerId);
  if (!def) return { providerId: a.providerId, accountId: a.id, status: "unsupported", fetchedAt: new Date().toISOString() };
  // auto mode: the app session first; on "no credentials" fall back to the CLI login
  let raw: Snapshot | undefined;
  for (const auth of authCandidates(a)) {
    raw = await fetchAccount(def, { ...a, auth }, authFetch);
    const missing = raw.status === "auth_required" && auth.type === "app_oauth";
    if (!missing) break;
  }
  if (!raw) return { providerId: a.providerId, accountId: a.id, status: "error", fetchedAt: new Date().toISOString() };
  const s = await withEstimatedSpend(a, raw);
  await db?.saveSnapshot(s).catch(() => undefined);
  return s;
}

async function refreshFx(settings: Settings) {
  const { load } = await import("@tauri-apps/plugin-store");
  const store = await load("fx.json");
  const fx = await resolveFx({
    fetchRates: fetchFrankfurter,
    cache: { get: async () => (await store.get<FxCache>("fx")) ?? undefined, set: async (c) => { await store.set("fx", c); await store.save(); } },
    now: new Date(),
    mode: settings.fx.mode,
    fixedUsdKrw: settings.fx.fixedUsdKrw,
  });
  useApp.getState().setFx(fx);
}

export function restartScheduler(settings: Settings) {
  scheduler?.stop();
  scheduler = createScheduler({
    fetchOne,
    minIntervalSec: (a) => getProvider(a.providerId)?.minIntervalSec ?? 300,
    idleSec: async () => {
      try {
        return await invoke<number>("idle_seconds");
      } catch {
        return 0;
      }
    },
  });
  scheduler.onSnapshot((s) => {
    onSnapshotAlerts(useApp.getState().snapshots[s.accountId] ?? baselineFor(s.accountId, baseline), s);
    useApp.getState().upsert(s);
    updateTray();
  });
  scheduler.start(settings.accounts, settings.refreshSec);
}

export const refreshNow = (accountId?: string) => scheduler?.refreshNow(accountId);

export async function updateSettings(next: Settings) {
  const prev = useApp.getState().settings;
  useApp.getState().setSettings(next);
  setupI18n(next.language);
  await saveSettings(next).catch((e) => console.warn("settings not saved", e));
  void applyWindowSettings(next, prev);
  updateTray();
  if (prev.demo !== next.demo) location.reload();
  if (prev.refreshSec !== next.refreshSec || JSON.stringify(prev.accounts) !== JSON.stringify(next.accounts)) restartScheduler(next);
  if (JSON.stringify(prev.fx) !== JSON.stringify(next.fx)) void refreshFx(next);
}

export async function boot() {
  registerAll();
  const app = useApp.getState();
  // Outside Tauri (plain browser, tests) there is no backend: show demo data.
  const inTauri = typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
  const demo = !inTauri || new URLSearchParams(location.search).has("demo");
  let settings = inTauri ? await loadSettings().catch(() => app.settings) : app.settings;
  setupI18n(settings.language);
  if (demo || settings.demo) {
    // ?lang=en|ko picks the demo language without touching saved settings (used for README screenshots)
    const lang = new URLSearchParams(location.search).get("lang");
    if (lang === "en" || lang === "ko") {
      const { language, currency } = defaultSettings(lang);
      settings = { ...settings, language, currency };
      setupI18n(language);
    }
    const d = demoData(new Date());
    app.setSettings({ ...settings, accounts: d.accounts });
    Object.values(d.snapshots).forEach(app.upsert);
    app.setFx({ USD: 1, KRW: 1400, CNY: 7.1 });
    app.setUsage(demoUsage(new Date()));
    app.setReady(true);
    return;
  }
  if (settings.accounts.length === 0) {
    const found = await detectSources().catch(() => []);
    settings = { ...settings, accounts: accountsFromDetection(found) };
    await saveSettings(settings).catch(() => undefined);
  }
  app.setSettings(settings);
  db = await openDb().catch(() => undefined);
  baseline = (await db?.lastWindows().catch(() => ({}))) ?? {};
  restartScheduler(settings);
  if (db) {
    const d = db;
    const sync = () => syncUsage(d).catch((e) => console.warn("usage sync failed", e));
    setTimeout(sync, 3_000);
    setInterval(sync, 10 * 60_000);
  }
  void refreshFx(settings);
  void applyWindowSettings(settings);
  setInterval(() => void refreshFx(useApp.getState().settings), 6 * 3600_000);
  setTimeout(checkBilling, 30_000);
  setInterval(checkBilling, 3600_000);
  await listen("tray://refresh", () => void refreshNow());
  await listen("tray://settings", () => useApp.getState().setSettingsOpen(true));
  app.setReady(true);
}
