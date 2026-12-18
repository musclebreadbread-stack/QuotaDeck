import { accountsFromDetection, buildCards, spendItems } from "./accounts";
import type { DetectedSourceTs } from "../core/bridge";
import type { AccountConfig } from "../providers/registry";

const det = (source: DetectedSourceTs["source"], ok: boolean, kind?: string): DetectedSourceTs =>
  ({ source, ok, error: kind ? ({ kind } as DetectedSourceTs["error"]) : null });

test("first run creates accounts for every CLI login found, including expired ones", () => {
  const accts = accountsFromDetection([
    det({ type: "claude_cli", config_dir: null }, true),
    det({ type: "codex_cli" }, true),
    det({ type: "gemini_cli" }, false, "Expired"),
    det({ type: "opencode_cli", entry: "opencode-go" }, false, "NoCredentials"),
    det({ type: "opencode_cli", entry: "openrouter" }, true),
  ]);
  expect(accts.map((a) => [a.providerId, a.auth.type])).toEqual([
    ["claude", "claude_cli"], ["codex", "codex_cli"], ["gemini", "gemini_cli"], ["openrouter", "opencode_cli"],
  ]);
  expect(new Set(accts.map((a) => a.id)).size).toBe(accts.length);
});

test("cards follow the saved order and skip hidden accounts", () => {
  const accounts: AccountConfig[] = ["a", "b", "c"].map((id) => ({ id, providerId: "claude", auth: { type: "none" }, enabled: true }));
  const cards = buildCards(accounts, {}, ["c", "a"], ["b"]);
  expect(cards.map((c) => c.accountId)).toEqual(["c", "a"]);
});

test("monthly spend items: subscription prices are exact, balance-derived spend is estimated", () => {
  const accounts: AccountConfig[] = [
    { id: "cl", providerId: "claude", auth: { type: "none" }, enabled: true,
      subscription: { plan: "Max", price: { amount: 100, currency: "USD" }, cycle: "monthly", billingDay: 1 } },
    { id: "ds", providerId: "deepseek", auth: { type: "none" }, enabled: true },
  ];
  const items = spendItems(accounts, {
    ds: { providerId: "deepseek", accountId: "ds", status: "ok", fetchedAt: "", estimated: true, spend: { month: { amount: 7, currency: "CNY" } } },
  });
  expect(items).toEqual([
    { money: { amount: 100, currency: "USD" }, estimated: false, kind: "subscription" },
    { money: { amount: 7, currency: "CNY" }, estimated: true, kind: "payg" },
  ]);
});
