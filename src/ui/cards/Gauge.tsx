import { severity } from "../format";

const CELLS = 10;

/** Segmented meter: ten cells, the last one partially filled. Color follows the alert thresholds. */
export function Gauge({ pct, thresholds, label }: { pct: number; thresholds?: number[]; label: string }) {
  const sev = severity(pct, thresholds);
  const clamped = Math.max(0, Math.min(100, pct));
  return (
    <div className="gauge" data-sev={sev} role="meter" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)}>
      {Array.from({ length: CELLS }, (_, i) => {
        const fill = Math.max(0, Math.min(1, clamped / 10 - i));
        return (
          <span key={i} className="gauge-cell">
            <span className="gauge-fill" style={{ width: `${fill * 100}%` }} />
          </span>
        );
      })}
    </div>
  );
}
