import { useTranslation } from "react-i18next";
import type { DayTotal } from "../../usage/tokens";

const TOOLS = [
  { key: "claude", name: "Claude", color: "var(--calm)" },
  { key: "codex", name: "Codex", color: "#7aa7ff" },
  { key: "gemini", name: "Gemini", color: "#c79bff" },
] as const;

const compact = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}k` : String(n));

/** Stacked daily token columns, drawn as plain SVG (no chart library). */
export function TokenBars({ days }: { days: DayTotal[] }) {
  const { t } = useTranslation();
  const max = Math.max(1, ...days.map((d) => d.claude + d.codex + d.gemini));
  const W = 280, H = 110, gap = 6;
  const bw = (W - gap * (days.length - 1)) / Math.max(1, days.length);
  return (
    <section className="panel">
      <h3 className="panel-title">{t("panel.tokens")}</h3>
      <svg viewBox={`0 0 ${W} ${H + 16}`} width="100%" role="img" aria-label={t("panel.tokens")}>
        {days.map((d, i) => {
          let y = H;
          return (
            <g key={d.day} data-testid="day-bar">
              <title>{`${d.day}: ${compact(d.claude + d.codex + d.gemini)}`}</title>
              {TOOLS.map(({ key, color }) => {
                const h = (d[key] / max) * H;
                y -= h;
                return h > 0 ? <rect key={key} x={i * (bw + gap)} y={y} width={bw} height={h} fill={color} rx={1.5} /> : null;
              })}
              <text x={i * (bw + gap) + bw / 2} y={H + 13} textAnchor="middle" className="axis">{d.day.slice(8)}</text>
            </g>
          );
        })}
      </svg>
      <p className="legend">
        {TOOLS.map((x) => (
          <span key={x.key}><i style={{ background: x.color }} />{x.name}</span>
        ))}
      </p>
    </section>
  );
}
