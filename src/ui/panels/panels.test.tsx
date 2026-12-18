import { render, screen } from "@testing-library/react";
import { TokenBars } from "./TokenBars";
import { ModelCostTable } from "./ModelCostTable";
import { LimitTrend } from "./LimitTrend";
import { setupI18n } from "../../i18n";

beforeAll(() => setupI18n("ko"));

test("token bars draw one column per day with a tool legend", () => {
  const days = Array.from({ length: 7 }, (_, i) => ({ day: `2026-12-1${i}`, claude: i * 1000, codex: 500, gemini: 0 }));
  render(<TokenBars days={days} />);
  expect(screen.getAllByTestId("day-bar")).toHaveLength(7);
  expect(screen.getByText("Claude")).toBeInTheDocument();
});

test("models without a known price say so instead of showing $0", () => {
  render(<ModelCostTable rows={[{ model: "claude-opus-5-5", tokens: 1_200_000, costUsd: 4.5 }, { model: "mystery", tokens: 10, costUsd: null }]} />);
  expect(screen.getByText("$4.50")).toBeInTheDocument();
  expect(screen.getByText("단가 없음")).toBeInTheDocument();
  expect(screen.getByText(/추정치/)).toBeInTheDocument();
});

test("limit trend renders a line per series and an empty state", () => {
  const { rerender } = render(<LimitTrend series={[{ label: "Claude 5시간", points: [{ t: 0, v: 10 }, { t: 1, v: 40 }] }]} />);
  expect(screen.getAllByTestId("trend-line")).toHaveLength(1);
  rerender(<LimitTrend series={[]} />);
  expect(screen.getByText("기록이 아직 없습니다")).toBeInTheDocument();
});
