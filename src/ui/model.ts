import type { Money, ProviderKind, Snapshot } from "../core/types";
import type { MonthlyTotal } from "../core/money";

/** What a card needs to render: one account and its latest snapshot. */
export interface CardModel {
  accountId: string;
  title: string;
  kind: ProviderKind;
  snapshot?: Snapshot;
  /** official usage page (manual cards) */
  url?: string;
}

export interface ViewProps {
  cards: CardModel[];
  now: Date;
  refreshSec: number | "manual";
  thresholds?: number[];
  total?: MonthlyTotal;
  /** subscription vs pay-as-you-go split of the monthly total, in display currency */
  split?: { subs?: Money; payg?: Money };
  onAction?: (action: "refresh" | "settings" | "loginApp" | "hide", accountId?: string) => void;
  onReorder?: (fromId: string, toId: string) => void;
}
