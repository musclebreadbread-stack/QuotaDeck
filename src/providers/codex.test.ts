import { codexProvider } from "./codex";
import { http, runProvider } from "./testkit";
import ok from "./__fixtures__/codex.ok.json";
import weeklyOnly from "./__fixtures__/codex.weekly-only.json";
import changed from "./__fixtures__/codex.changed.json";

test("ok response yields 5h and weekly windows and the plan", async () => {
  const s = await runProvider(codexProvider, [http(200, ok)]);
  expect(s.status).toBe("ok");
  expect(s.plan).toBe("ChatGPT Plus");
  expect(s.windows!.map((w) => [w.id, w.usedPct, w.windowSec])).toEqual([
    ["five_hour", 0, 18000],
    ["seven_day", 12, 604800],
  ]);
  expect(s.windows![0].resetsAt).toBe(new Date(1797564650 * 1000).toISOString());
});

test("account with only a weekly window still works and shows credits", async () => {
  const s = await runProvider(codexProvider, [http(200, weeklyOnly)]);
  expect(s.windows!.map((w) => w.id)).toEqual(["seven_day"]);
  expect(s.plan).toBe("ChatGPT Pro");
  expect(s.balance).toEqual({ amount: 12.5, currency: "USD" });
});

test("changed response shape is an error", async () => {
  const s = await runProvider(codexProvider, [http(200, changed)]);
  expect(s.status).toBe("error");
  expect(s.message).toBe("error.unexpected_response");
});

test("401 asks to log in to Codex again", async () => {
  const s = await runProvider(codexProvider, [http(401, "{}")]);
  expect(s.status).toBe("auth_required");
  expect(s.message).toBe("error.codex_relogin");
});

test("request sends bearer token and account id headers to chatgpt.com", () => {
  const [r] = codexProvider.request({ id: "x", providerId: "codex", auth: { type: "codex_cli" }, enabled: true });
  expect(r.url).toBe("https://chatgpt.com/backend-api/wham/usage");
  expect(r.headers).toEqual([["Authorization", "Bearer {{token}}"], ["ChatGPT-Account-Id", "{{account_id}}"]]);
});
