import { resolveFx, type FxCache } from "./fx";

const now = new Date("2026-12-18T00:00:00Z");
const memCache = (init?: FxCache) => {
  let v = init;
  return { get: async () => v, set: async (x: FxCache) => { v = x; }, peek: () => v };
};

test("fresh fetch is used and cached", async () => {
  const c = memCache();
  const r = await resolveFx({ fetchRates: async () => ({ KRW: 1400 }), cache: c, now });
  expect(r).toEqual({ USD: 1, KRW: 1400 });
  expect(c.peek()!.rates.KRW).toBe(1400);
});

test("a cache younger than a day is used without fetching", async () => {
  const fetchRates = vi.fn(async () => ({ KRW: 1500 }));
  const c = memCache({ at: "2026-12-17T12:00:00Z", rates: { USD: 1, KRW: 1390 } });
  expect(await resolveFx({ fetchRates, cache: c, now })).toEqual({ USD: 1, KRW: 1390 });
  expect(fetchRates).not.toHaveBeenCalled();
});

test("offline falls back to a stale cache, then to the fixed rate, then null", async () => {
  const fail = async () => { throw new Error("offline"); };
  const stale = memCache({ at: "2026-11-01T00:00:00Z", rates: { USD: 1, KRW: 1300 } });
  expect(await resolveFx({ fetchRates: fail, cache: stale, now })).toEqual({ USD: 1, KRW: 1300 });
  expect(await resolveFx({ fetchRates: fail, cache: memCache(), now, fixedUsdKrw: 1450 })).toEqual({ USD: 1, KRW: 1450 });
  expect(await resolveFx({ fetchRates: fail, cache: memCache(), now })).toBeNull();
});

test("fixed mode never fetches", async () => {
  const fetchRates = vi.fn(async () => ({ KRW: 1 }));
  expect(await resolveFx({ fetchRates, cache: memCache(), now, mode: "fixed", fixedUsdKrw: 1400 })).toEqual({ USD: 1, KRW: 1400 });
  expect(fetchRates).not.toHaveBeenCalled();
});
