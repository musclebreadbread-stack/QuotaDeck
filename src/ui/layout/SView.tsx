import { useTranslation } from "react-i18next";
import type { ViewProps } from "../model";
import { riskScore } from "../../core/time";
import { Gauge } from "../cards/Gauge";
import { isDimmed } from "../cards/StatusBadge";
import { fmtMoney, fmtReset } from "../format";

/** Narrow window: one line per service, riskiest first. */
export function SView({ cards, now, refreshSec, thresholds }: ViewProps) {
  const { t, i18n } = useTranslation();
  const rows = [...cards]
    .filter((c) => c.kind !== "manual")
    .sort((a, b) => (b.snapshot ? riskScore(b.snapshot) : -2) - (a.snapshot ? riskScore(a.snapshot) : -2));
  return (
    <ul className="s-list">
      {rows.map((c) => {
        const s = c.snapshot;
        const top = s?.windows?.length ? [...s.windows].sort((a, b) => b.usedPct - a.usedPct)[0] : undefined;
        const failed = !s || s.status === "error" || s.status === "auth_required" || s.status === "unsupported";
        const dim = isDimmed(s, now, refreshSec);
        const minutes = s ? Math.round((now.getTime() - Date.parse(s.fetchedAt)) / 60000) : 0;
        return (
          <li key={c.accountId} className="s-row" data-testid="s-row" data-account={c.accountId} data-dim={dim || undefined}>
            <span className="s-name">{c.title}</span>
            {failed ? (
              <span className="s-error">{s ? t(s.message ?? "error.http") : "…"}</span>
            ) : top ? (
              <>
                <Gauge pct={top.usedPct} thresholds={thresholds} label={`${c.title} ${t(top.label, { arg: top.labelArg })}`} />
                <span className="win-pct">{Math.round(top.usedPct)}%</span>
                <span className="win-reset">{fmtReset(top.resetsAt, now, t)}</span>
              </>
            ) : s?.balance ? (
              <span className="s-balance">{fmtMoney(s.balance, i18n.language)}</span>
            ) : null}
            {dim && s && !failed && <span className="badge badge-stale">{t("status.staleMin", { n: Math.max(1, minutes) })}</span>}
          </li>
        );
      })}
    </ul>
  );
}
