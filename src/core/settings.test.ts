import { defaultSettings, mergeSettings } from "./settings";

test("Korean OS defaults to ko + KRW, others to en + USD", () => {
  expect(defaultSettings("ko-KR")).toMatchObject({ language: "ko", currency: "KRW" });
  expect(defaultSettings("en-US")).toMatchObject({ language: "en", currency: "USD" });
  expect(defaultSettings("de-DE")).toMatchObject({ language: "en", currency: "USD" });
});

test("defaults follow the spec's global constraints", () => {
  const s = defaultSettings("ko");
  expect(s.refreshSec).toBe(300);
  expect(s.alerts.thresholds).toEqual([80, 95]);
  expect(s.alerts.billingDaysBefore).toBe(3);
  expect(s.display.fontScale).toBe(100);
});

test("stored partial settings merge over defaults without losing new keys", () => {
  const s = mergeSettings(defaultSettings("en"), { currency: "KRW", alerts: { thresholds: [70, 90] } });
  expect(s.currency).toBe("KRW");
  expect(s.alerts.thresholds).toEqual([70, 90]);
  expect(s.alerts.billingDaysBefore).toBe(3);
});
