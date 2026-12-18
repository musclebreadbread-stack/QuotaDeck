import { create } from "zustand";
import type { Snapshot } from "../core/types";
import type { Settings } from "../core/settings";
import { defaultSettings } from "../core/settings";
import type { FxRates } from "../core/money";
import type { DayTotal, ModelCost } from "../usage/tokens";
import type { TrendSeries } from "../ui/panels/LimitTrend";

export interface UsagePanels {
  days: DayTotal[];
  costs: ModelCost[];
  trend: TrendSeries[];
}

interface AppState {
  loginFor: { provider: "claude" | "codex"; accountId: string } | null;
  setLoginFor(v: AppState["loginFor"]): void;
  usage: UsagePanels;
  setUsage(u: UsagePanels): void;
  ready: boolean;
  settings: Settings;
  snapshots: Record<string, Snapshot>;
  fx: FxRates | null;
  settingsOpen: boolean;
  setReady(r: boolean): void;
  setSettings(s: Settings): void;
  upsert(s: Snapshot): void;
  setFx(f: FxRates | null): void;
  setSettingsOpen(o: boolean): void;
}

export const useApp = create<AppState>((set) => ({
  loginFor: null,
  setLoginFor: (loginFor) => set({ loginFor }),
  usage: { days: [], costs: [], trend: [] },
  setUsage: (usage) => set({ usage }),
  ready: false,
  settings: defaultSettings(typeof navigator === "undefined" ? "en" : navigator.language),
  snapshots: {},
  fx: null,
  settingsOpen: false,
  setReady: (ready) => set({ ready }),
  setSettings: (settings) => set({ settings }),
  upsert: (s) => set((st) => ({ snapshots: { ...st.snapshots, [s.accountId]: s } })),
  setFx: (fx) => set({ fx }),
  setSettingsOpen: (settingsOpen) => set({ settingsOpen }),
}));
