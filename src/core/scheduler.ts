import type { AccountConfig } from "../providers/registry";
import type { Snapshot } from "./types";

const TICK_MS = 5_000;
const IDLE_PAUSE_SEC = 600;
const MAX_BACKOFF_MIN = 30;
const RESET_GRACE_MS = 30_000;

interface Deps {
  fetchOne: (a: AccountConfig) => Promise<Snapshot>;
  minIntervalSec: (a: AccountConfig) => number;
  idleSec: () => Promise<number>;
  now?: () => number;
}

interface State {
  account: AccountConfig;
  nextDue: number;
  failures: number;
  lastGood?: Snapshot;
  inFlight: boolean;
}

export function createScheduler(deps: Deps) {
  const now = deps.now ?? (() => Date.now());
  const listeners = new Set<(s: Snapshot) => void>();
  let states: State[] = [];
  let interval: number | "manual" = 300;
  let timer: ReturnType<typeof setInterval> | undefined;

  const emit = (s: Snapshot) => listeners.forEach((cb) => cb(s));

  function regularDelayMs(st: State): number {
    if (interval === "manual") return Number.POSITIVE_INFINITY;
    return Math.max(interval, deps.minIntervalSec(st.account)) * 1000;
  }

  async function run(st: State): Promise<void> {
    if (st.inFlight) return;
    st.inFlight = true;
    let snap: Snapshot;
    try {
      snap = await deps.fetchOne(st.account);
    } catch {
      snap = {
        providerId: st.account.providerId, accountId: st.account.id, status: "error",
        fetchedAt: new Date(now()).toISOString(), message: "error.unexpected_response",
      };
    }
    st.inFlight = false;
    const t = now();
    if (snap.transient) {
      st.failures += 1;
      const waitMin = Math.min(MAX_BACKOFF_MIN, 2 ** st.failures);
      st.nextDue = t + waitMin * 60_000;
      emit(st.lastGood ? { ...st.lastGood, status: "stale", message: snap.message } : snap);
      return;
    }
    st.failures = 0;
    if (snap.status === "ok") st.lastGood = snap;
    let next = t + regularDelayMs(st);
    for (const w of snap.windows ?? []) {
      const r = w.resetsAt ? Date.parse(w.resetsAt) : NaN;
      if (!Number.isNaN(r) && r > t) next = Math.min(next, r + RESET_GRACE_MS);
    }
    st.nextDue = next;
    emit(snap);
  }

  async function tick(): Promise<void> {
    if ((await deps.idleSec()) > IDLE_PAUSE_SEC) return;
    const t = now();
    await Promise.all(states.filter((s) => s.account.enabled && s.nextDue <= t).map(run));
  }

  return {
    start(accounts: AccountConfig[], intervalSec: number | "manual") {
      this.stop();
      interval = intervalSec;
      const t = now();
      states = accounts.map((account) => ({
        account, failures: 0, inFlight: false,
        nextDue: intervalSec === "manual" ? Number.POSITIVE_INFINITY : t,
      }));
      timer = setInterval(() => void tick(), TICK_MS);
      if (intervalSec !== "manual") void tick();
    },
    async refreshNow(accountId?: string) {
      await Promise.all(states.filter((s) => s.account.enabled && (!accountId || s.account.id === accountId)).map(run));
    },
    stop() {
      if (timer) clearInterval(timer);
      timer = undefined;
    },
    onSnapshot(cb: (s: Snapshot) => void) {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
  };
}

export type Scheduler = ReturnType<typeof createScheduler>;
