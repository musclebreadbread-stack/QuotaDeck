import { createScheduler } from "./scheduler";
import type { AccountConfig } from "../providers/registry";
import type { Snapshot } from "./types";

const acct = (id: string, providerId = id): AccountConfig => ({
  id, providerId, auth: { type: "none" }, enabled: true,
});
const ok = (a: AccountConfig, extra: Partial<Snapshot> = {}): Snapshot => ({
  providerId: a.providerId, accountId: a.id, status: "ok", fetchedAt: new Date().toISOString(), ...extra,
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-18T00:00:00Z"));
});
afterEach(() => vi.useRealTimers());

function setup(fetchOne: (a: AccountConfig) => Promise<Snapshot>, minInterval: Record<string, number> = {}, idle = 0) {
  return createScheduler({
    fetchOne,
    minIntervalSec: (a) => minInterval[a.providerId] ?? 0,
    idleSec: async () => idle,
  });
}

test("never polls faster than the provider's minIntervalSec", async () => {
  const fetchOne = vi.fn(async (a: AccountConfig) => ok(a));
  const s = setup(fetchOne, { slow: 600 });
  s.start([acct("slow")], 60);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(fetchOne).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(594_000); // t = 595s < 600s
  expect(fetchOne).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(30_000);
  expect(fetchOne).toHaveBeenCalledTimes(2);
  s.stop();
});

test("two transient failures push the next attempt out by 4 minutes and emit stale", async () => {
  const seen: Snapshot[] = [];
  let calls = 0;
  const fetchOne = vi.fn(async (a: AccountConfig) => {
    calls++;
    if (calls === 1) return ok(a);
    return { ...ok(a), status: "error", transient: true } as Snapshot;
  });
  const s = setup(fetchOne);
  s.onSnapshot((x) => seen.push(x));
  s.start([acct("c")], 60);
  await vi.advanceTimersByTimeAsync(1_000); // call 1 ok
  await vi.advanceTimersByTimeAsync(60_000); // call 2 fails -> wait 2 min
  expect(fetchOne).toHaveBeenCalledTimes(2);
  expect(seen.at(-1)!.status).toBe("stale");
  await vi.advanceTimersByTimeAsync(120_000); // call 3 fails -> wait 4 min
  expect(fetchOne).toHaveBeenCalledTimes(3);
  await vi.advanceTimersByTimeAsync(200_000);
  expect(fetchOne).toHaveBeenCalledTimes(3);
  await vi.advanceTimersByTimeAsync(60_000);
  expect(fetchOne).toHaveBeenCalledTimes(4);
  s.stop();
});

test("one account throwing does not stop the others", async () => {
  const seen: Snapshot[] = [];
  const fetchOne = vi.fn(async (a: AccountConfig) => {
    if (a.id === "bad") throw new Error("boom");
    return ok(a);
  });
  const s = setup(fetchOne);
  s.onSnapshot((x) => seen.push(x));
  s.start([acct("bad"), acct("good")], 60);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(seen.find((x) => x.accountId === "good")?.status).toBe("ok");
  expect(seen.find((x) => x.accountId === "bad")?.status).toBe("error");
  s.stop();
});

test("a passed resetsAt triggers a refresh within 60 seconds", async () => {
  const fetchOne = vi.fn(async (a: AccountConfig) =>
    ok(a, { windows: [{ id: "5h", label: "x", usedPct: 99, resetsAt: new Date(Date.now() + 10_000).toISOString() }] }),
  );
  const s = setup(fetchOne);
  s.start([acct("c")], 900);
  await vi.advanceTimersByTimeAsync(1_000);
  expect(fetchOne).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(70_000);
  expect(fetchOne).toHaveBeenCalledTimes(2);
  s.stop();
});

test("does not poll while the user is idle", async () => {
  const fetchOne = vi.fn(async (a: AccountConfig) => ok(a));
  const s = setup(fetchOne, {}, 900);
  s.start([acct("c")], 60);
  await vi.advanceTimersByTimeAsync(120_000);
  expect(fetchOne).not.toHaveBeenCalled();
  s.stop();
});

test("manual interval only fetches on refreshNow", async () => {
  const fetchOne = vi.fn(async (a: AccountConfig) => ok(a));
  const s = setup(fetchOne);
  s.start([acct("c")], "manual");
  await vi.advanceTimersByTimeAsync(600_000);
  expect(fetchOne).not.toHaveBeenCalled();
  await s.refreshNow();
  expect(fetchOne).toHaveBeenCalledTimes(1);
  s.stop();
});
