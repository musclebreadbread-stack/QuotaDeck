import { useState } from "react";
import type { ViewProps } from "../model";
import { Card } from "../cards/Card";
import { SpendHeader } from "../cards/SpendHeader";

/** Medium window: spend header + card grid. Cards can be dragged to reorder. */
export function MView({ cards, now, refreshSec, thresholds, total, split, onAction, onReorder }: ViewProps) {
  const [dragging, setDragging] = useState<string | null>(null);
  return (
    <div className="m-view">
      <SpendHeader total={total} subs={split?.subs} payg={split?.payg} />
      <div className="grid">
        {cards.map((c) => (
          <div
            key={c.accountId}
            className="grid-cell"
            draggable
            onDragStart={() => setDragging(c.accountId)}
            onDragOver={(e) => e.preventDefault()}
            onDrop={() => { if (dragging && dragging !== c.accountId) onReorder?.(dragging, c.accountId); setDragging(null); }}
          >
            <Card card={c} now={now} refreshSec={refreshSec} thresholds={thresholds} onAction={onAction} />
          </div>
        ))}
      </div>
    </div>
  );
}
