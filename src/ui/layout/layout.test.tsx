import { render, screen, within } from "@testing-library/react";
import { tierFor } from "./useLayoutTier";
import { SView } from "./SView";
import { MView } from "./MView";
import { setupI18n } from "../../i18n";
import type { Snapshot } from "../../core/types";
import type { CardModel } from "../model";

beforeAll(() => setupI18n("ko"));

const NOW = new Date("2026-12-18T00:00:00Z");
const card = (id: string, snap: Partial<Snapshot>, extra: Partial<CardModel> = {}): CardModel => ({
  accountId: id, title: id, kind: "subscription",
  snapshot: { providerId: id, accountId: id, status: "ok", fetchedAt: NOW.toISOString(), ...snap }, ...extra,
});
const win = (usedPct: number) => [{ id: "five_hour", label: "window.five_hour", usedPct }];

test("tier boundaries are 480 and 900", () => {
  expect(tierFor(479)).toBe("S");
  expect(tierFor(480)).toBe("M");
  expect(tierFor(899)).toBe("M");
  expect(tierFor(900)).toBe("L");
});

test("S view lists the riskiest service first and errors last", () => {
  render(<SView now={NOW} refreshSec={300} cards={[
    card("low", { windows: win(10) }),
    card("err", { status: "error", message: "error.network" }),
    card("high", { windows: win(90) }),
  ]} />);
  const rows = screen.getAllByTestId("s-row").map((r) => r.getAttribute("data-account"));
  expect(rows).toEqual(["high", "low", "err"]);
});

test("stale snapshots show how old they are", () => {
  const old = new Date(NOW.getTime() - 20 * 60_000).toISOString();
  render(<SView now={NOW} refreshSec={300} cards={[card("c", { windows: win(10), fetchedAt: old })]} />);
  expect(screen.getByText("20분 전 데이터")).toBeInTheDocument();
});

test("estimated snapshots carry the estimate badge", () => {
  render(<MView now={NOW} refreshSec={300} total={{ byCurrency: [], partialEstimate: false, fxMissing: false }}
    cards={[card("ds", { balance: { amount: 3, currency: "USD" }, estimated: true }, { kind: "payg" })]} />);
  expect(screen.getByText("추정")).toBeInTheDocument();
});

test("missing exchange rate shows amounts per currency instead of a total", () => {
  render(<MView now={NOW} refreshSec={300} cards={[]} total={{
    byCurrency: [{ amount: 25, currency: "USD" }, { amount: 29000, currency: "KRW" }], partialEstimate: false, fxMissing: true,
  }} />);
  const header = screen.getByTestId("spend-header");
  expect(within(header).getByText("환율 없음")).toBeInTheDocument();
  expect(within(header).getByText(/US\$25|\$25/)).toBeInTheDocument();
  expect(within(header).getByText(/₩29,000/)).toBeInTheDocument();
});

test("a passed reset shows 'reset, waiting' instead of a negative countdown", () => {
  const past = new Date(NOW.getTime() - 60_000).toISOString();
  render(<SView now={NOW} refreshSec={300} cards={[card("c", { windows: [{ id: "five_hour", label: "window.five_hour", usedPct: 90, resetsAt: past }] })]} />);
  expect(screen.getByText("리셋됨 · 갱신 대기")).toBeInTheDocument();
});

test("switching to English changes the header copy", async () => {
  const i18n = setupI18n("en");
  render(<MView now={NOW} refreshSec={300} cards={[]} total={{ total: { amount: 10, currency: "USD" }, byCurrency: [], partialEstimate: false, fxMissing: false }} />);
  expect(screen.getByText("This month on AI")).toBeInTheDocument();
  await i18n.changeLanguage("ko");
});
