import type { ReactNode } from "react";
import type { ViewProps } from "../model";
import { MView } from "./MView";

/** Wide window: the M view plus the analysis panels (token usage, cost, trend). */
export function LView(props: ViewProps & { panels?: ReactNode }) {
  return (
    <div className="l-view">
      <MView {...props} />
      {props.panels && <aside className="panels">{props.panels}</aside>}
    </div>
  );
}
