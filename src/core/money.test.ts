import { convert, monthlyTotal, nextBillingDate, monthlyCostOf } from "./money";

const fx = { USD: 1, KRW: 1400, CNY: 7 };

describe("nextBillingDate", () => {
  test("day 31 in February falls on the last day of February", () => {
    expect(nextBillingDate(31, "monthly", 1, new Date(2027, 1, 10))).toBe("2027-02-28");
  });
  test("a billing day already passed this month moves to next month", () => {
    expect(nextBillingDate(5, "monthly", 1, new Date(2026, 11, 18))).toBe("2027-01-05");
  });
  test("today counts as the billing date", () => {
    expect(nextBillingDate(18, "monthly", 1, new Date(2026, 11, 18, 15))).toBe("2026-12-18");
  });
  test("yearly uses the start month", () => {
    expect(nextBillingDate(10, "yearly", 3, new Date(2026, 11, 18))).toBe("2027-03-10");
  });
});

test("yearly price counts as one twelfth per month", () => {
  expect(monthlyCostOf({ plan: "x", price: { amount: 120000, currency: "KRW" }, cycle: "yearly", billingDay: 1 }))
    .toEqual({ amount: 10000, currency: "KRW" });
});

test("convert goes through USD rates", () => {
  expect(convert({ amount: 20, currency: "USD" }, "KRW", fx)).toBe(28000);
  expect(convert({ amount: 70, currency: "CNY" }, "USD", fx)).toBe(10);
});

test("USD 20 + KRW 29,000 in KRW at 1,400 is 57,000", () => {
  const r = monthlyTotal([
    { money: { amount: 20, currency: "USD" }, estimated: false },
    { money: { amount: 29000, currency: "KRW" }, estimated: false },
  ], "KRW", fx);
  expect(r.total).toEqual({ amount: 57000, currency: "KRW" });
  expect(r.fxMissing).toBe(false);
  expect(r.partialEstimate).toBe(false);
});

test("without exchange rates the total is withheld and amounts are listed per currency", () => {
  const r = monthlyTotal([
    { money: { amount: 20, currency: "USD" }, estimated: false },
    { money: { amount: 5, currency: "USD" }, estimated: false },
    { money: { amount: 29000, currency: "KRW" }, estimated: false },
  ], "KRW", null);
  expect(r.total).toBeUndefined();
  expect(r.fxMissing).toBe(true);
  expect(r.byCurrency).toEqual([{ amount: 25, currency: "USD" }, { amount: 29000, currency: "KRW" }]);
});

test("a currency missing from the rate table also withholds the total", () => {
  const r = monthlyTotal([{ money: { amount: 3, currency: "EUR" }, estimated: false }], "KRW", fx);
  expect(r.total).toBeUndefined();
  expect(r.fxMissing).toBe(true);
});

test("any estimated item marks the total as partially estimated", () => {
  const r = monthlyTotal([
    { money: { amount: 1, currency: "USD" }, estimated: true },
    { money: { amount: 1, currency: "USD" }, estimated: false },
  ], "USD", fx);
  expect(r.partialEstimate).toBe(true);
});
