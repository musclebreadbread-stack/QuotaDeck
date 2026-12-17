import { claudeProvider } from "./claude";
import { http, runProvider } from "./testkit";
import ok from "./__fixtures__/claude.ok.json";
import partial from "./__fixtures__/claude.partial.json";
import changed from "./__fixtures__/claude.changed.json";

test("ok response yields 5h, weekly and per-model weekly windows", async () => {
  const s = await runProvider(claudeProvider, [http(200, ok, "max")]);
  expect(s.status).toBe("ok");
  expect(s.plan).toBe("Claude Max");
  const ids = s.windows!.map((w) => w.id);
  expect(ids).toEqual(["five_hour", "seven_day", "weekly:fable"]);
  const five = s.windows![0];
  expect(five.usedPct).toBe(14.5);
  expect(five.resetsAt).toBe("2026-12-18T03:20:00.000Z");
  expect(five.windowSec).toBe(18000);
  expect(s.windows![2].labelArg).toBe("Fable");
  for (const w of s.windows!) expect(w.usedPct).toBeGreaterThanOrEqual(0);
});

test("partial response keeps the windows that exist and reports extra usage spend", async () => {
  const s = await runProvider(claudeProvider, [http(200, partial)]);
  expect(s.status).toBe("ok");
  expect(s.windows!.map((w) => w.id)).toEqual(["five_hour"]);
  expect(s.spend?.month).toEqual({ amount: 12.5, currency: "USD" });
});

test("changed response shape is an error, never 0%", async () => {
  const s = await runProvider(claudeProvider, [http(200, changed)]);
  expect(s.status).toBe("error");
  expect(s.message).toBe("error.unexpected_response");
  expect(s.windows).toBeUndefined();
});

test("401 asks to log in to Claude Code again", async () => {
  const s = await runProvider(claudeProvider, [http(401, "{}")]);
  expect(s.status).toBe("auth_required");
  expect(s.message).toBe("error.claude_relogin");
});

test("missing credentials says Claude Code is not logged in", async () => {
  const s = await runProvider(claudeProvider, [{ ok: false, err: { kind: "NoCredentials" } }]);
  expect(s.status).toBe("auth_required");
  expect(s.message).toBe("error.claude_not_logged_in");
});
