import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Settings } from "../../core/settings";
import type { AccountConfig } from "../../providers/registry";
import { getProvider, listProviders } from "../../providers/registry";
import { manualTemplates } from "../../providers/manual";
import type { SettingsDeps } from "./SettingsDialog";
import { Field, Toggle } from "./fields";

const KEY_PROVIDERS = ["openrouter", "deepseek", "ollama", "opencode-go"];

function KeyEditor({ keyName, deps }: { keyName: string; deps: SettingsDeps }) {
  const { t } = useTranslation();
  const [has, setHas] = useState(false);
  const [draft, setDraft] = useState("");
  useEffect(() => { void deps.secretHas(keyName).then(setHas); }, [keyName, deps]);
  return (
    <Field label={t("settings.apiKey")}>
      {(id) => (
        <span className="row">
          <input id={id} type="password" autoComplete="off" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={has ? t("settings.keySaved") : t("settings.keyMissing")} />
          <button type="button" disabled={!draft.trim()} onClick={async () => { await deps.secretSet(keyName, draft.trim()); setDraft(""); setHas(true); }}>{t("settings.save")}</button>
          {has && <button type="button" onClick={async () => { await deps.secretDelete(keyName); setHas(false); }}>{t("settings.delete")}</button>}
          <span className="muted">{has ? t("settings.keySaved") : t("settings.keyMissing")}</span>
        </span>
      )}
    </Field>
  );
}

function SubscriptionEditor({ a, update }: { a: AccountConfig; update: (a: AccountConfig) => void }) {
  const { t } = useTranslation();
  const sub = a.subscription ?? { plan: "", price: { amount: 0, currency: "USD" }, cycle: "monthly" as const, billingDay: 1 };
  const set = (patch: Partial<typeof sub>) => update({ ...a, subscription: { ...sub, ...patch } });
  return (
    <fieldset className="sub">
      <legend>{t("settings.subscription")}</legend>
      <Field label={t("settings.plan")}>{(id) => <input id={id} value={sub.plan} onChange={(e) => set({ plan: e.target.value })} />}</Field>
      <Field label={t("settings.price")}>
        {(id) => (
          <span className="row">
            <input id={id} type="number" min={0} step="0.01" value={sub.price.amount || ""} onChange={(e) => set({ price: { ...sub.price, amount: Number(e.target.value) } })} />
            <select aria-label="currency" value={sub.price.currency} onChange={(e) => set({ price: { ...sub.price, currency: e.target.value } })}>
              {["USD", "KRW", "EUR", "JPY", "CNY"].map((c) => <option key={c}>{c}</option>)}
            </select>
            <select aria-label="cycle" value={sub.cycle} onChange={(e) => set({ cycle: e.target.value as "monthly" | "yearly" })}>
              <option value="monthly">{t("settings.cycleMonthly")}</option>
              <option value="yearly">{t("settings.cycleYearly")}</option>
            </select>
          </span>
        )}
      </Field>
      <Field label={t("settings.billingDay")}>{(id) => <input id={id} type="number" min={1} max={31} value={sub.billingDay} onChange={(e) => set({ billingDay: Number(e.target.value) || 1 })} />}</Field>
    </fieldset>
  );
}

export function ServicesTab({ settings, onChange, deps }: { settings: Settings; onChange: (s: Settings) => void; deps: SettingsDeps }) {
  const { t } = useTranslation();
  const lang = settings.language;
  const [addProvider, setAddProvider] = useState("openrouter");
  const [addTemplate, setAddTemplate] = useState(manualTemplates[0].id);
  const setAccounts = (accounts: AccountConfig[]) => onChange({ ...settings, accounts });
  const update = (a: AccountConfig) => setAccounts(settings.accounts.map((x) => (x.id === a.id ? a : x)));
  const uniqueId = (p: string) => {
    let n = 1;
    while (settings.accounts.some((a) => a.id === `${p}-${n}`)) n++;
    return `${p}-${n}`;
  };
  const addService = () => {
    const def = getProvider(addProvider);
    if (!def) return;
    const id = uniqueId(addProvider);
    const auth = KEY_PROVIDERS.includes(addProvider) ? { type: "keyring" as const, key: `${addProvider}:${id}` } : def.defaultAuth;
    setAccounts([...settings.accounts, { id, providerId: addProvider, auth, enabled: true }]);
  };
  const addManual = () => {
    const tpl = manualTemplates.find((x) => x.id === addTemplate)!;
    setAccounts([...settings.accounts, {
      id: uniqueId("manual"), providerId: "manual", label: tpl.name, auth: { type: "none" }, enabled: true,
      subscription: { plan: tpl.plan, price: { amount: 0, currency: lang === "ko" ? "KRW" : "USD" }, cycle: "monthly", billingDay: 1 },
      extra: { template: tpl.id, url: tpl.url },
    }]);
  };
  return (
    <div className="tab-body">
      {settings.accounts.map((a) => {
        const def = getProvider(a.providerId);
        return (
          <section key={a.id} className="acct">
            <header className="row">
              <strong>{a.label ?? def?.displayName[lang] ?? a.providerId}</strong>
              <span className="muted">{a.id}</span>
              <Toggle label={t("settings.enabled")} checked={a.enabled} onChange={(v) => update({ ...a, enabled: v })} />
              <button type="button" onClick={() => setAccounts(settings.accounts.filter((x) => x.id !== a.id))}>{t("settings.remove")}</button>
            </header>
            {a.auth.type === "keyring" && <KeyEditor keyName={a.auth.key} deps={deps} />}
            {(a.providerId === "claude" || a.providerId === "codex") && (
              <Field label={t("settings.authMode")}>
                {(id) => (
                  <select id={id} value={a.authMode ?? "auto"} onChange={(e) => update({ ...a, authMode: e.target.value as AccountConfig["authMode"] })}>
                    <option value="auto">{t("settings.authAuto")}</option>
                    <option value="cli">{t("settings.authCli")}</option>
                    <option value="app">{t("settings.authApp")}</option>
                  </select>
                )}
              </Field>
            )}
            {(def?.kind === "subscription" || def?.kind === "manual") && <SubscriptionEditor a={a} update={update} />}
          </section>
        );
      })}
      <div className="row add">
        <Field label={t("settings.addService")}>
          {(id) => (
            <select id={id} value={addProvider} onChange={(e) => setAddProvider(e.target.value)}>
              {listProviders().filter((p) => p.kind !== "manual").map((p) => <option key={p.id} value={p.id}>{p.displayName[lang]}</option>)}
            </select>
          )}
        </Field>
        <button type="button" onClick={addService}>{t("settings.add")}</button>
      </div>
      <div className="row add">
        <Field label={t("settings.addManual")}>
          {(id) => (
            <select id={id} value={addTemplate} onChange={(e) => setAddTemplate(e.target.value)}>
              {manualTemplates.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
            </select>
          )}
        </Field>
        <button type="button" onClick={addManual}>{t("settings.add")}</button>
      </div>
    </div>
  );
}
