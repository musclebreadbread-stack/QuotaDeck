import { opencodeGoProvider } from "./opencodeGo";
import { http, runProvider } from "./testkit";
import ok from "./__fixtures__/opencode-go.ok.json";

test("rolling, weekly and monthly windows in order; rate-limited counts as 100%", async () => {
  const s = await runProvider(opencodeGoProvider, [http(200, ok)]);
  expect(s.status).toBe("ok");
  expect(s.experimental).toBe(true);
  expect(s.windows!.map((w) => [w.id, w.usedPct, w.windowSec])).toEqual([
    ["five_hour", 35, 18000],
    ["seven_day", 20, 604800],
    ["month", 100, 2592000],
  ]);
});

test("changed shape is an error", async () => {
  const s = await runProvider(opencodeGoProvider, [http(200, { usage: { rolling: { pct: 1 } } })]);
  expect(s.status).toBe("error");
  expect(s.message).toBe("error.unexpected_response");
});

test("403 EntitlementError means not subscribed", async () => {
  const s = await runProvider(opencodeGoProvider, [http(403, { type: "error", error: { type: "EntitlementError" } })]);
  expect(s.status).toBe("unsupported");
  expect(s.message).toBe("error.opencode_go_not_subscribed");
});

test("401 is an invalid key", async () => {
  const s = await runProvider(opencodeGoProvider, [http(401, "")]);
  expect(s.status).toBe("auth_required");
});
