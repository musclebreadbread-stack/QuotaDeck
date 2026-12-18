import { useTranslation } from "react-i18next";
import type { ModelCost } from "../../usage/tokens";
import { fmtMoney } from "../format";

const compact = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));

export function ModelCostTable({ rows }: { rows: ModelCost[] }) {
  const { t } = useTranslation();
  return (
    <section className="panel">
      <h3 className="panel-title">{t("panel.costs")}</h3>
      {rows.length === 0 ? (
        <p className="muted">{t("panel.noData")}</p>
      ) : (
        <table className="cost-table">
          <thead>
            <tr><th>{t("panel.model")}</th><th>{t("panel.tokensCol")}</th><th>{t("panel.costCol")}</th></tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.model}>
                <td>{r.model}</td>
                <td>{compact(r.tokens)}</td>
                <td>{r.costUsd === null ? <span className="muted">{t("panel.noPrice")}</span> : fmtMoney({ amount: r.costUsd, currency: "USD" }, "en")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="note">{t("panel.estimateNote")}</p>
    </section>
  );
}
