import { invoke } from "@tauri-apps/api/core";
import type { Settings } from "../core/settings";
import type { Snapshot } from "../core/types";
import { billingDue, evaluateAlerts } from "../core/alerts";
import { getProvider } from "../providers/registry";
import { riskScore } from "../core/time";
import { fmtMoney } from "../ui/format";
import i18n from "../i18n";
import { useApp } from "./store";

export const REPO = "musclebreadbread-stack/QuotaDeck";
const inTauri = () => typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

async function notify(body: string) {
  if (!inTauri()) return;
  const n = await import("@tauri-apps/plugin-notification");
  let ok = await n.isPermissionGranted();
  if (!ok) ok = (await n.requestPermission()) === "granted";
  if (ok) n.sendNotification({ title: "QuotaDeck", body });
}

function nameOf(accountId: string): string {
  const { settings } = useApp.getState();
  const a = settings.accounts.find((x) => x.id === accountId);
  return a?.label ?? (a && getProvider(a.providerId)?.displayName[settings.language]) ?? accountId;
}

/** Called for every new snapshot, before it replaces the previous one in the store. */
export function onSnapshotAlerts(prev: Snapshot | undefined, next: Snapshot) {
  const { settings } = useApp.getState();
  const rules = {
    thresholds: settings.alerts.thresholds,
    onReset: settings.alerts.onReset,
    balanceFloor: settings.alerts.balanceFloor !== undefined ? { amount: settings.alerts.balanceFloor, currency: "USD" } : undefined,
    quietHours: settings.alerts.quietHours,
  };
  for (const e of evaluateAlerts(prev, next, rules, new Date())) {
    const name = nameOf(e.accountId);
    const w = next.windows?.find((x) => "windowId" in e && x.id === e.windowId);
    const window = w ? i18n.t(w.label, { arg: w.labelArg }) : "";
    if (e.kind === "threshold") void notify(i18n.t("notify.threshold", { name, window, pct: Math.round(e.usedPct) }));
    else if (e.kind === "reset") void notify(i18n.t("notify.reset", { name, window }));
    else void notify(i18n.t("notify.balance", { name, amount: fmtMoney(e.amount, settings.language) }));
  }
}

const billed = new Set<string>();
export function checkBilling() {
  const { settings, snapshots } = useApp.getState();
  const n = settings.alerts.billingDaysBefore;
  for (const s of Object.values(snapshots)) {
    const key = `${s.accountId}:${s.nextBillingDate}`;
    if (billed.has(key) || !billingDue(s.nextBillingDate, n, new Date())) continue;
    billed.add(key);
    void notify(i18n.t("notify.billing", { name: nameOf(s.accountId), n, date: s.nextBillingDate }));
  }
}

/** Apply window/OS options that live outside React. */
export async function applyWindowSettings(s: Settings, prev?: Settings) {
  if (!inTauri()) return;
  const { getCurrentWindow } = await import("@tauri-apps/api/window");
  const w = getCurrentWindow();
  if (!prev || prev.display.alwaysOnTop !== s.display.alwaysOnTop) await w.setAlwaysOnTop(s.display.alwaysOnTop).catch(() => undefined);
  if (!prev || prev.display.skipTaskbar !== s.display.skipTaskbar) await w.setSkipTaskbar(s.display.skipTaskbar).catch(() => undefined);
  if (!prev || prev.autostart !== s.autostart) await setAutostart(s.autostart).catch(() => undefined);
}

export async function setAutostart(on: boolean) {
  if (!inTauri()) return;
  const a = await import("@tauri-apps/plugin-autostart");
  if (on && !(await a.isEnabled())) await a.enable();
  if (!on && (await a.isEnabled())) await a.disable();
}

/** Tray tooltip: the highest usage across services, or just the app name. */
export function updateTray() {
  if (!inTauri()) return;
  const { settings, snapshots } = useApp.getState();
  let text = "QuotaDeck";
  if (settings.display.trayMode === "max_pct") {
    const top = Object.values(snapshots).filter((s) => s.windows?.length).sort((a, b) => riskScore(b) - riskScore(a))[0];
    if (top) text = `QuotaDeck · ${nameOf(top.accountId)} ${Math.round(riskScore(top))}%`;
  }
  void invoke("set_tray_tooltip", { text }).catch(() => undefined);
}

/** Version info + per-account status codes only. No tokens, emails or keys. */
export function diagnostics(version: string): string {
  const { settings, snapshots } = useApp.getState();
  return JSON.stringify({
    app: `QuotaDeck ${version}`,
    ua: navigator.userAgent,
    lang: settings.language,
    accounts: settings.accounts.map((a) => ({
      provider: a.providerId, auth: a.auth.type, enabled: a.enabled,
      status: snapshots[a.id]?.status, message: snapshots[a.id]?.message, fetchedAt: snapshots[a.id]?.fetchedAt,
    })),
  }, null, 2);
}

export async function checkUpdate(current: string): Promise<{ latest: string; current: string }> {
  const { fetch } = await import("@tauri-apps/plugin-http");
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" } });
  if (!r.ok) return { latest: current, current };
  const body = (await r.json()) as { tag_name?: string };
  return { latest: (body.tag_name ?? current).replace(/^v/, ""), current };
}
