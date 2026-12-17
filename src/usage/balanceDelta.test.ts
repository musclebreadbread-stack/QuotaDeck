import { estimateSpend } from "./balanceDelta";

// Local-time boundaries: build timestamps from local Date parts.
const at = (y: number, m: number, d: number, h = 12) => new Date(y, m - 1, d, h).toISOString();
const now = new Date(2026, 11, 18, 18); // Fri 18 Dec 2026, local

test("sums decreases and ignores top-ups", () => {
  const hist = [10, 8, 8, 20, 15].map((amount, i) => ({ ts: at(2026, 12, 18, 8 + i), amount }));
  expect(estimateSpend(hist, now)).toEqual({ today: 7, week: 7, month: 7 });
});

test("splits into today / this week (Mon start) / this month", () => {
  const hist = [
    { ts: at(2026, 11, 30), amount: 50 }, // Nov
    { ts: at(2026, 12, 1), amount: 45 }, // Dec 1: -5 month
    { ts: at(2026, 12, 14), amount: 40 }, // Mon Dec 14: -5 week
    { ts: at(2026, 12, 18, 9), amount: 39 }, // today: -1
  ];
  expect(estimateSpend(hist, now)).toEqual({ today: 1, week: 6, month: 11 });
});

test("empty or single snapshot spends nothing", () => {
  expect(estimateSpend([], now)).toEqual({ today: 0, week: 0, month: 0 });
  expect(estimateSpend([{ ts: at(2026, 12, 18), amount: 5 }], now)).toEqual({ today: 0, week: 0, month: 0 });
});
