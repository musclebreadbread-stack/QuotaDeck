import { useTranslation } from "react-i18next";
import type { MonthlyTotal } from "../../core/money";
import type { Money } from "../../core/types";
import { fmtMoney } from "../format";

export function SpendHeader({ total, subs, payg }: { total?: MonthlyTotal; subs?: Money; payg?: Money }) {
  const { t, i18n } = useTranslation();
  if (!total) return null;
  const lang = i18n.language;
  return (
    <section className="spend" data-testid="spend-header">
      <h1 className="spend-label">{t("spend.thisMonth")}</h1>
      {total.total ? (
        <p className="spend-total">{fmtMoney(total.total, lang)}</p>
      ) : (
        <p className="spend-total spend-split">
          {total.byCurrency.map((m) => <span key={m.currency}>{fmtMoney(m, lang)}</span>)}
        </p>
      )}
      <p className="spend-meta">
        {subs && <span>{t("spend.subs", { v: fmtMoney(subs, lang) })}</span>}
        {payg && <span>{t("spend.payg", { v: fmtMoney(payg, lang) })}</span>}
        {total.partialEstimate && <span className="badge">{t("spend.partialEstimate")}</span>}
        {total.fxMissing && <span className="badge badge-stale">{t("spend.fxMissing")}</span>}
      </p>
    </section>
  );
}
