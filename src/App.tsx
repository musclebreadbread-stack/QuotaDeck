import "./index.css";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useApp } from "./app/store";
import { boot, refreshNow, updateSettings } from "./app/runtime";
import { buildCards, spendItems } from "./app/accounts";
import { monthlyTotal } from "./core/money";
import { useLayoutTier } from "./ui/layout/useLayoutTier";
import { SView } from "./ui/layout/SView";
import { MView } from "./ui/layout/MView";
import { LView } from "./ui/layout/LView";
import { setupI18n } from "./i18n";
import { TokenBars } from "./ui/panels/TokenBars";
import { ModelCostTable } from "./ui/panels/ModelCostTable";
import { LimitTrend } from "./ui/panels/LimitTrend";
import type { ViewProps } from "./ui/model";
import { SettingsDialog, type SettingsDeps } from "./ui/settings/SettingsDialog";
import { secretDelete, secretHas, secretSet } from "./core/bridge";
import { checkUpdate, diagnostics, setAutostart } from "./app/effects";
import { AppLoginDialog, type LoginDeps } from "./ui/settings/AppLoginDialog";
import { supportsAppLogin } from "./app/authMode";
import { invoke } from "@tauri-apps/api/core";

const APP_VERSION = "0.1.0";

setupI18n(useApp.getState().settings.language);

function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function App() {
  const { t } = useTranslation();
  const { settings, snapshots, fx, ready, usage, settingsOpen, setSettingsOpen, loginFor, setLoginFor } = useApp();
  const loginDeps: LoginDeps = useMemo(() => ({
    begin: (provider) => invoke("oauth_begin", { provider }),
    complete: (flowId, pasted, account) => invoke("oauth_complete", { flowId, pasted, account }),
    openUrl: async (url) => { const { openUrl } = await import("@tauri-apps/plugin-opener"); await openUrl(url); },
  }), []);
  const deps: SettingsDeps = useMemo(() => ({
    secretHas: (k) => secretHas(k).catch(() => false),
    secretSet: (k, v) => secretSet(k, v),
    secretDelete: (k) => secretDelete(k),
    copyText: (text) => navigator.clipboard.writeText(text),
    diagnostics: () => diagnostics(APP_VERSION),
    setAutostart,
    checkUpdate: () => checkUpdate(APP_VERSION),
  }), []);
  const tier = useLayoutTier();
  const now = useNow();

  useEffect(() => {
    boot().catch((e) => console.warn("boot failed", e));
  }, []);

  useEffect(() => {
    document.documentElement.style.fontSize = `${(14 * settings.display.fontScale) / 100}px`;
    document.documentElement.dataset.theme = settings.display.theme;
    // Only the background fades; text and gauges stay fully opaque for legibility.
    document.body.style.background = `color-mix(in srgb, var(--ink) ${settings.display.opacity}%, transparent)`;
  }, [settings.display]);

  const cards = useMemo(
    () => buildCards(settings.accounts, snapshots, settings.cardOrder, settings.hiddenAccounts, settings.language),
    [settings, snapshots],
  );
  const { total, split } = useMemo(() => {
    const items = spendItems(settings.accounts, snapshots);
    const part = (k: "subscription" | "payg") => monthlyTotal(items.filter((i) => i.kind === k), settings.currency, fx).total;
    return { total: monthlyTotal(items, settings.currency, fx), split: { subs: part("subscription"), payg: part("payg") } };
  }, [settings, snapshots, fx]);

  const onReorder = (from: string, to: string) => {
    const ids = cards.map((c) => c.accountId);
    const next = ids.filter((id) => id !== from);
    next.splice(next.indexOf(to), 0, from);
    void updateSettings({ ...settings, cardOrder: next });
  };
  const onAction: ViewProps["onAction"] = (a, id) => {
    if (a === "refresh") void refreshNow(id);
    else if (a === "hide" && id) void updateSettings({ ...settings, hiddenAccounts: [...settings.hiddenAccounts, id] });
    else if (a === "loginApp" && id) {
      const acct = settings.accounts.find((x) => x.id === id);
      if (acct && supportsAppLogin(acct.providerId)) setLoginFor({ provider: acct.providerId as "claude" | "codex", accountId: id });
    }
    else setSettingsOpen(true);
  };
  const props: ViewProps = {
    cards, now, refreshSec: settings.refreshSec, thresholds: settings.alerts.thresholds, total, split, onAction, onReorder,
  };

  return (
    <main className="app" data-tier={tier}>
      <h1 className="sr-only">QuotaDeck</h1>
      <nav className="toolbar" aria-label="QuotaDeck">
        <button type="button" onClick={() => void refreshNow()} title={t("actions.refresh")} aria-label={t("actions.refresh")}>↻</button>
        <button type="button" onClick={() => setSettingsOpen(true)} title={t("actions.settings")} aria-label={t("actions.settings")}>⚙</button>
      </nav>
      {ready && cards.length === 0 ? (
        <section className="empty">
          <h2>{t("empty.title")}</h2>
          <p>{t("empty.body")}</p>
          <button type="button" onClick={() => setSettingsOpen(true)}>{t("empty.action")}</button>
        </section>
      ) : tier === "S" ? (
        <SView {...props} />
      ) : tier === "M" ? (
        <MView {...props} />
      ) : (
        <LView {...props} panels={<>
          <TokenBars days={usage.days} />
          <ModelCostTable rows={usage.costs} />
          <LimitTrend series={usage.trend} />
        </>} />
      )}
      {loginFor && (
        <AppLoginDialog provider={loginFor.provider} accountId={loginFor.accountId} deps={loginDeps}
          onDone={() => { setLoginFor(null); void refreshNow(loginFor.accountId); }} onClose={() => setLoginFor(null)} />
      )}
      {settingsOpen && (
        <SettingsDialog settings={settings} onChange={(s) => void updateSettings(s)} onClose={() => setSettingsOpen(false)} deps={deps} />
      )}
    </main>
  );
}

export default App;
