import { useTranslation } from "react-i18next";
import type { Snapshot, UsageWindow } from "../../core/types";
import type { CardModel, ViewProps } from "../model";
import { Gauge } from "./Gauge";
import { StatusBadges, isDimmed } from "./StatusBadge";
import { fmtMoney, fmtReset } from "../format";

function WindowRow({ w, now, thresholds }: { w: UsageWindow; now: Date; thresholds?: number[] }) {
  const { t } = useTranslation();
  const label = t(w.label, { arg: w.labelArg });
  return (
    <div className="win-row">
      <span className="win-label">{label}</span>
      <Gauge pct={w.usedPct} thresholds={thresholds} label={label} />
      <span className="win-pct">{Math.round(w.usedPct)}%</span>
      <span className="win-reset">{fmtReset(w.resetsAt, now, t)}</span>
    </div>
  );
}

function MoneyRows({ s }: { s: Snapshot }) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const rows: [string, string][] = [];
  if (s.balance) {
    const total = s.balance.total !== undefined ? ` ${t("money.of", { v: fmtMoney({ amount: s.balance.total, currency: s.balance.currency }, lang) })}` : "";
    rows.push([t("money.balance"), fmtMoney(s.balance, lang) + total]);
  }
  for (const k of ["today", "week", "month"] as const) {
    const m = s.spend?.[k];
    if (m) rows.push([t(`money.${k}`), fmtMoney(m, lang)]);
  }
  if (rows.length === 0) return null;
  return (
    <dl className="money">
      {rows.map(([k, v]) => (
        <div key={k} className="money-row"><dt>{k}</dt><dd>{v}</dd></div>
      ))}
    </dl>
  );
}

export function Card({ card, now, refreshSec, thresholds, onAction }: { card: CardModel } & Pick<ViewProps, "now" | "refreshSec" | "thresholds" | "onAction">) {
  const { t, i18n } = useTranslation();
  const s = card.snapshot;
  const failed = s && (s.status === "error" || s.status === "auth_required" || s.status === "unsupported");
  return (
    <article className="card" data-kind={card.kind} data-dim={isDimmed(s, now, refreshSec) || undefined} data-account={card.accountId}>
      <header className="card-head">
        <h2 className="card-title">{card.title}</h2>
        {s?.plan && <span className="card-plan">{s.plan}</span>}
        <StatusBadges s={s} now={now} refreshSec={refreshSec} />
      </header>
      {failed && (
        <div className="card-error" role="status">
          <p>{t(s!.message ?? "error.http")}</p>
          {s!.status === "auth_required" && (card.snapshot?.providerId === "claude" || card.snapshot?.providerId === "codex") && (
            <button type="button" onClick={() => onAction?.("loginApp", card.accountId)}>{t("actions.loginApp")}</button>
          )}
          {s!.message?.startsWith("error.api_key") && (
            <button type="button" onClick={() => onAction?.("settings", card.accountId)}>{t("actions.openSettings")}</button>
          )}
        </div>
      )}
      {!failed && s?.windows?.map((w) => <WindowRow key={w.id} w={w} now={now} thresholds={thresholds} />)}
      {!failed && s && <MoneyRows s={s} />}
      {card.kind === "manual" && s && (
        <p className="manual-line">
          {s.monthlyCost ? t("manual.monthly", { v: fmtMoney(s.monthlyCost, i18n.language) }) : t("manual.noPlan")}
          {s.nextBillingDate && <> · {t("manual.next", { date: s.nextBillingDate.slice(5).replace("-", "/") })}</>}
          {card.url && <> · <a href={card.url} target="_blank" rel="noreferrer">{t("manual.open")}</a></>}
        </p>
      )}
    </article>
  );
}
