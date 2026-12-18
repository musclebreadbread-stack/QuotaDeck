import { useTranslation } from "react-i18next";
import type { Snapshot } from "../../core/types";
import { isStale } from "../../core/time";

/** Small badges: stale age, estimate, experimental. Returns nothing when there is nothing to flag. */
export function StatusBadges({ s, now, refreshSec }: { s?: Snapshot; now: Date; refreshSec: number | "manual" }) {
  const { t } = useTranslation();
  if (!s) return null;
  const interval = refreshSec === "manual" ? 3600 : refreshSec;
  const staleMin = s.status === "stale" || isStale(s.fetchedAt, interval, now)
    ? Math.max(1, Math.round((now.getTime() - Date.parse(s.fetchedAt)) / 60000))
    : undefined;
  return (
    <span className="badges">
      {staleMin !== undefined && <span className="badge badge-stale">{t("status.staleMin", { n: staleMin })}</span>}
      {s.estimated && <span className="badge">{t("status.estimated")}</span>}
      {s.experimental && <span className="badge">{t("status.experimental")}</span>}
    </span>
  );
}

export function isDimmed(s: Snapshot | undefined, now: Date, refreshSec: number | "manual"): boolean {
  if (!s) return true;
  return s.status === "stale" || isStale(s.fetchedAt, refreshSec === "manual" ? 3600 : refreshSec, now);
}
