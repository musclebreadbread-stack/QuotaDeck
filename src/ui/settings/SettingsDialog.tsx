import { useState } from "react";
import { useTranslation } from "react-i18next";
import { defaultSettings, REFRESH_CHOICES, type Settings } from "../../core/settings";
import { ServicesTab } from "./ServicesTab";
import { Field, Toggle } from "./fields";

export interface SettingsDeps {
  secretHas(key: string): Promise<boolean>;
  secretSet(key: string, value: string): Promise<void>;
  secretDelete(key: string): Promise<void>;
  copyText(text: string): Promise<void>;
  diagnostics(): string;
  setAutostart?(on: boolean): Promise<void>;
  checkUpdate?(): Promise<{ latest: string; current: string }>;
}

const TABS = ["general", "services", "display", "alerts", "advanced"] as const;
type Tab = (typeof TABS)[number];

export function SettingsDialog({ settings, onChange, onClose, deps }: {
  settings: Settings; onChange: (s: Settings) => void; onClose: () => void; deps: SettingsDeps;
}) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>("general");
  const set = (patch: Partial<Settings>) => onChange({ ...settings, ...patch });
  const setDisplay = (p: Partial<Settings["display"]>) => set({ display: { ...settings.display, ...p } });
  const setAlerts = (p: Partial<Settings["alerts"]>) => set({ alerts: { ...settings.alerts, ...p } });
  return (
    <div className="dialog-backdrop" role="presentation" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={t("settings.title")} onClick={(e) => e.stopPropagation()}>
        <header className="dialog-head">
          <h2>{t("settings.title")}</h2>
          <button type="button" onClick={onClose}>{t("settings.close")}</button>
        </header>
        <div role="tablist" className="tabs">
          {TABS.map((k) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>{t(`settings.tabs.${k}`)}</button>
          ))}
        </div>
        {tab === "general" && <General settings={settings} set={set} deps={deps} />}
        {tab === "services" && <ServicesTab settings={settings} onChange={onChange} deps={deps} />}
        {tab === "display" && (
          <div className="tab-body">
            <Field label={t("settings.theme")}>
              {(id) => (
                <select id={id} value={settings.display.theme} onChange={(e) => setDisplay({ theme: e.target.value as Settings["display"]["theme"] })}>
                  <option value="dark">{t("settings.themeDark")}</option>
                  <option value="light">{t("settings.themeLight")}</option>
                  <option value="system">{t("settings.themeSystem")}</option>
                </select>
              )}
            </Field>
            <Field label={`${t("settings.opacity")} ${settings.display.opacity}%`}>
              {(id) => <input id={id} type="range" min={70} max={100} value={settings.display.opacity} onChange={(e) => setDisplay({ opacity: Number(e.target.value) })} />}
            </Field>
            <Field label={`${t("settings.fontScale")} ${settings.display.fontScale}%`}>
              {(id) => <input id={id} type="range" min={100} max={150} step={10} value={settings.display.fontScale} onChange={(e) => setDisplay({ fontScale: Number(e.target.value) })} />}
            </Field>
            <Toggle label={t("settings.alwaysOnTop")} checked={settings.display.alwaysOnTop} onChange={(v) => setDisplay({ alwaysOnTop: v })} />
            <Toggle label={t("settings.skipTaskbar")} checked={settings.display.skipTaskbar} onChange={(v) => setDisplay({ skipTaskbar: v })} />
            <Field label={t("settings.trayMode")}>
              {(id) => (
                <select id={id} value={settings.display.trayMode} onChange={(e) => setDisplay({ trayMode: e.target.value as "max_pct" | "icon" })}>
                  <option value="max_pct">{t("settings.trayMaxPct")}</option>
                  <option value="icon">{t("settings.trayIcon")}</option>
                </select>
              )}
            </Field>
          </div>
        )}
        {tab === "alerts" && (
          <div className="tab-body">
            <Field label={t("settings.thresholds")}>
              {(id) => (
                <span className="row">
                  {[0, 1].map((i) => (
                    <input key={i} id={i === 0 ? id : undefined} aria-label={`${t("settings.thresholds")} ${i + 1}`} type="number" min={1} max={100}
                      value={settings.alerts.thresholds[i] ?? ""} onChange={(e) => {
                        const th = [...settings.alerts.thresholds];
                        th[i] = Number(e.target.value);
                        setAlerts({ thresholds: th });
                      }} />
                  ))}
                </span>
              )}
            </Field>
            <Toggle label={t("settings.onReset")} checked={settings.alerts.onReset} onChange={(v) => setAlerts({ onReset: v })} />
            <Field label={t("settings.balanceFloor")}>
              {(id) => <input id={id} type="number" min={0} step="0.5" value={settings.alerts.balanceFloor ?? ""} onChange={(e) => setAlerts({ balanceFloor: e.target.value ? Number(e.target.value) : undefined })} />}
            </Field>
            <Field label={t("settings.billingDays")}>
              {(id) => <input id={id} type="number" min={0} max={30} value={settings.alerts.billingDaysBefore} onChange={(e) => setAlerts({ billingDaysBefore: Number(e.target.value) })} />}
            </Field>
            <Field label={t("settings.quietHours")}>
              {(id) => (
                <span className="row">
                  <input id={id} type="time" value={settings.alerts.quietHours?.from ?? ""} onChange={(e) => setAlerts({ quietHours: e.target.value ? { from: e.target.value, to: settings.alerts.quietHours?.to ?? "07:00" } : undefined })} />
                  <span>–</span>
                  <input aria-label={`${t("settings.quietHours")} end`} type="time" value={settings.alerts.quietHours?.to ?? ""} onChange={(e) => settings.alerts.quietHours && setAlerts({ quietHours: { ...settings.alerts.quietHours, to: e.target.value } })} />
                </span>
              )}
            </Field>
          </div>
        )}
        {tab === "advanced" && <Advanced settings={settings} set={set} deps={deps} />}
      </div>
    </div>
  );
}

function General({ settings, set, deps }: { settings: Settings; set: (p: Partial<Settings>) => void; deps: SettingsDeps }) {
  const { t } = useTranslation();
  return (
    <div className="tab-body">
      <Field label={t("settings.language")}>
        {(id) => (
          <select id={id} value={settings.language} onChange={(e) => set({ language: e.target.value as Settings["language"] })}>
            <option value="ko">한국어</option>
            <option value="en">English</option>
          </select>
        )}
      </Field>
      <Field label={t("settings.currency")}>
        {(id) => (
          <select id={id} value={settings.currency} onChange={(e) => set({ currency: e.target.value as Settings["currency"] })}>
            <option value="KRW">KRW (₩)</option>
            <option value="USD">USD ($)</option>
          </select>
        )}
      </Field>
      <Field label={t("settings.fxMode")}>
        {(id) => (
          <span className="row">
            <select id={id} value={settings.fx.mode} onChange={(e) => set({ fx: { ...settings.fx, mode: e.target.value as "auto" | "fixed" } })}>
              <option value="auto">{t("settings.fxAuto")}</option>
              <option value="fixed">{t("settings.fxFixed")}</option>
            </select>
            <input aria-label={t("settings.fxFixedRate")} placeholder={t("settings.fxFixedRate")} type="number" min={1}
              value={settings.fx.fixedUsdKrw ?? ""} onChange={(e) => set({ fx: { ...settings.fx, fixedUsdKrw: e.target.value ? Number(e.target.value) : undefined } })} />
          </span>
        )}
      </Field>
      <Field label={t("settings.refresh")}>
        {(id) => (
          <select id={id} value={String(settings.refreshSec)} onChange={(e) => set({ refreshSec: e.target.value === "manual" ? "manual" : Number(e.target.value) })}>
            {REFRESH_CHOICES.map((c) => (
              <option key={c} value={String(c)}>{c === "manual" ? t("settings.refreshManual") : t("settings.minutes", { n: c / 60 })}</option>
            ))}
          </select>
        )}
      </Field>
      <Toggle label={t("settings.autostart")} checked={settings.autostart} onChange={(v) => { set({ autostart: v }); void deps.setAutostart?.(v); }} />
    </div>
  );
}

function Advanced({ settings, set, deps }: { settings: Settings; set: (p: Partial<Settings>) => void; deps: SettingsDeps }) {
  const { t } = useTranslation();
  const [json, setJson] = useState(() => JSON.stringify(settings.advanced.priceOverrides, null, 2));
  const [jsonError, setJsonError] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [update, setUpdate] = useState<string>("");
  const commitJson = () => {
    try {
      const v = JSON.parse(json || "{}");
      if (typeof v !== "object" || v === null || Array.isArray(v)) throw new Error("shape");
      setJsonError(false);
      set({ advanced: { ...settings.advanced, priceOverrides: v } });
    } catch {
      setJsonError(true);
    }
  };
  const roots = settings.advanced.logRoots;
  return (
    <div className="tab-body">
      <Field label={t("settings.priceOverrides")}>
        {(id) => <textarea id={id} rows={5} spellCheck={false} value={json} onChange={(e) => setJson(e.target.value)} onBlur={commitJson} />}
      </Field>
      {jsonError && <p role="alert" className="error-text">{t("settings.invalidJson")}</p>}
      <fieldset className="sub">
        <legend>{t("settings.logRoots")}</legend>
        {(["claude", "codex", "gemini"] as const).map((k) => (
          <Field key={k} label={k}>
            {(id) => <input id={id} value={roots[k] ?? ""} placeholder="(default)" onChange={(e) => set({ advanced: { ...settings.advanced, logRoots: { ...roots, [k]: e.target.value || undefined } } })} />}
          </Field>
        ))}
      </fieldset>
      <Toggle label={t("settings.demo")} checked={settings.demo} onChange={(v) => set({ demo: v })} />
      <div className="row">
        <button type="button" onClick={async () => { await deps.copyText(deps.diagnostics()); setCopied(true); }}>{copied ? t("settings.copied") : t("settings.copyDiagnostics")}</button>
        {deps.checkUpdate && (
          <button type="button" onClick={async () => {
            const r = await deps.checkUpdate!();
            setUpdate(r.latest && r.latest !== r.current ? t("settings.updateAvailable", { v: r.latest }) : t("settings.upToDate", { v: r.current }));
          }}>{t("settings.checkUpdate")}</button>
        )}
        <button type="button" className="danger" onClick={() => {
          if (!confirmReset) return setConfirmReset(true);
          set({ ...defaultSettings(settings.language) });
          setConfirmReset(false);
        }}>{confirmReset ? t("settings.resetConfirm") : t("settings.resetData")}</button>
      </div>
      {update && <p className="muted">{update}</p>}
    </div>
  );
}
