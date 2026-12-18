import { useTranslation } from "react-i18next";

export interface TrendSeries {
  label: string;
  points: { t: number; v: number }[];
}

const COLORS = ["var(--calm)", "#7aa7ff", "#c79bff", "var(--warn)"];

/** Usage % of each subscription's tightest window over the last 24 hours. */
export function LimitTrend({ series }: { series: TrendSeries[] }) {
  const { t } = useTranslation();
  const W = 280, H = 80;
  const all = series.flatMap((s) => s.points);
  const t0 = Math.min(...all.map((p) => p.t)), t1 = Math.max(...all.map((p) => p.t));
  const x = (v: number) => (t1 === t0 ? W : ((v - t0) / (t1 - t0)) * W);
  const y = (v: number) => H - (Math.min(100, v) / 100) * H;
  return (
    <section className="panel">
      <h3 className="panel-title">{t("panel.trend")}</h3>
      {all.length === 0 ? (
        <p className="muted">{t("panel.noData")}</p>
      ) : (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label={t("panel.trend")}>
            <line x1={0} x2={W} y1={y(80)} y2={y(80)} className="threshold" />
            {series.map((s, i) => (
              <polyline key={s.label} data-testid="trend-line" fill="none" stroke={COLORS[i % COLORS.length]} strokeWidth={2}
                points={s.points.map((p) => `${x(p.t)},${y(p.v)}`).join(" ")} />
            ))}
          </svg>
          <p className="legend">
            {series.map((s, i) => <span key={s.label}><i style={{ background: COLORS[i % COLORS.length] }} />{s.label}</span>)}
          </p>
        </>
      )}
    </section>
  );
}
