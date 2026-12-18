import type { TFunction } from "i18next";
import type { Money } from "../core/types";
import { countdown } from "../core/time";

export function fmtMoney(m: Money, lang: string): string {
  const locale = lang === "ko" ? "ko-KR" : "en-US";
  const digits = m.currency === "KRW" || m.currency === "JPY" ? 0 : 2;
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: m.currency, maximumFractionDigits: digits, minimumFractionDigits: digits }).format(m.amount);
  } catch {
    return `${m.amount.toFixed(digits)} ${m.currency}`;
  }
}

export function fmtDuration(sec: number, t: TFunction): string {
  const d = Math.floor(sec / 86400);
  const h = Math.floor((sec % 86400) / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (d > 0) return h > 0 ? t("time.dh", { d, h }) : t("time.d", { n: d });
  if (h > 0) return m > 0 ? t("time.hm", { h, m }) : t("time.h", { n: h });
  return t("time.m", { n: Math.max(1, m) });
}

/** "1시간 20분 후" / "리셋됨 · 갱신 대기" / "" */
export function fmtReset(resetsAt: string | undefined, now: Date, t: TFunction): string {
  const c = countdown(resetsAt, now);
  if (c.kind === "none") return "";
  if (c.kind === "reset") return t("status.reset");
  return t("time.in", { t: fmtDuration(c.sec, t) });
}

export function severity(pct: number, thresholds: number[] = [80, 95]): "calm" | "warn" | "crit" {
  const [warn = 80, crit = 95] = thresholds;
  if (pct >= crit) return "crit";
  if (pct >= warn) return "warn";
  return "calm";
}
