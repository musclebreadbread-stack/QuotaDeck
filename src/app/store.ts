import { create } from "zustand";
import type { Snapshot } from "../core/types";
import type { Settings } from "../core/settings";
import { defaultSettings } from "../core/settings";
import type { FxRates } from "../core/money";

interface AppState {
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
