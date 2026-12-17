import { geminiProvider } from "./gemini";
import { http, runProvider } from "./testkit";
import loadOk from "./__fixtures__/gemini.load-ok.json";
import loadUnsupported from "./__fixtures__/gemini.load-unsupported.json";
import quotaOk from "./__fixtures__/gemini.quota-ok.json";

test("quota buckets become one window per model family", async () => {
  const s = await runProvider(geminiProvider, [http(200, loadOk), http(200, quotaOk)]);
  expect(s.status).toBe("ok");
  expect(s.windows!.map((w) => [w.id, w.labelArg, Math.round(w.usedPct)])).toEqual([
    ["model:gemini-2.5-pro", "Pro", 20],
    ["model:gemini-2.5-flash", "Flash", 5],
    ["model:gemini-2.5-flash-lite", "Flash Lite", 0],
  ]);
});

test("follow-up quota request carries the Code Assist project", () => {
  const follow = geminiProvider.followUp!([{ status: 200, body: JSON.stringify(loadOk) }], {
    id: "g", providerId: "gemini", auth: { type: "gemini_cli" }, enabled: true,
  });
  expect(follow[0].url).toBe("https://cloudcode-pa.googleapis.com/v1internal:retrieveUserQuota");
  expect(JSON.parse(follow[0].body!)).toEqual({ project: "projects-fake-123" });
});

test("UNSUPPORTED_CLIENT accounts are reported as unsupported with guidance", async () => {
  const s = await runProvider(geminiProvider, [http(200, loadUnsupported)]);
  expect(s.status).toBe("unsupported");
  expect(s.message).toBe("error.gemini_unsupported_client");
});

test("403 on the quota call is reported as forbidden", async () => {
  const s = await runProvider(geminiProvider, [http(200, loadOk), http(403, "")]);
  expect(s.status).toBe("error");
  expect(s.message).toBe("error.gemini_forbidden");
});
