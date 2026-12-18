import { useState } from "react";
import { useTranslation } from "react-i18next";

export interface LoginDeps {
  begin(provider: string): Promise<{ authorize_url: string; flow_id: string }>;
  complete(flowId: string, pasted: string, account: string): Promise<void>;
  openUrl(url: string): Promise<void>;
}

/** Sign in from the app: open the provider's page, then paste back the code or redirect URL. */
export function AppLoginDialog({ provider, accountId, deps, onDone, onClose }: {
  provider: "claude" | "codex"; accountId: string; deps: LoginDeps; onDone: () => void; onClose: () => void;
}) {
  const { t } = useTranslation();
  const [flow, setFlow] = useState<string | null>(null);
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const start = async () => {
    setError("");
    try {
      const b = await deps.begin(provider);
      setFlow(b.flow_id);
      await deps.openUrl(b.authorize_url);
    } catch (e) {
      setError(String(e));
    }
  };
  const finish = async () => {
    if (!flow) return;
    setBusy(true);
    try {
      await deps.complete(flow, pasted, accountId);
      onDone();
    } catch (e) {
      setError(String(e));
      setFlow(null);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="dialog-backdrop" role="presentation" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" aria-label={t("login.title")} onClick={(e) => e.stopPropagation()}>
        <header className="dialog-head">
          <h2>{t("login.title")}</h2>
          <button type="button" onClick={onClose}>{t("settings.close")}</button>
        </header>
        <div className="tab-body">
          <p className="muted">{t("login.intro")}</p>
          <button type="button" onClick={() => void start()}>{t("login.open")}</button>
          {flow && (
            <>
              <p>{t(provider === "claude" ? "login.hintClaude" : "login.hintCodex")}</p>
              <label className="field-stack">
                <span>{t("login.paste")}</span>
                <input value={pasted} onChange={(e) => setPasted(e.target.value)} autoComplete="off" spellCheck={false} />
              </label>
              <button type="button" disabled={!pasted.trim() || busy} onClick={() => void finish()}>{t("login.finish")}</button>
            </>
          )}
          {error && <p role="alert" className="error-text">{t("login.failed")} ({error})</p>}
        </div>
      </div>
    </div>
  );
}
