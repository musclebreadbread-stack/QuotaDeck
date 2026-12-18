import { manualProvider, manualTemplates } from "./manual";
import { runProvider } from "./testkit";

test("manual card reports plan, monthly cost and next billing date without any network call", async () => {
  const s = await runProvider(manualProvider, [], {
    label: "Gemini",
    subscription: { plan: "Google AI Pro", price: { amount: 29000, currency: "KRW" }, cycle: "monthly", billingDay: 28 },
    extra: { url: "https://gemini.google.com/usage" },
  });
  expect(s.status).toBe("ok");
  expect(s.plan).toBe("Google AI Pro");
  expect(s.monthlyCost).toEqual({ amount: 29000, currency: "KRW" });
  expect(s.nextBillingDate).toBe("2026-12-28");
  expect(manualProvider.request({ id: "x", providerId: "manual", auth: { type: "none" }, enabled: true })).toEqual([]);
});

test("manual card without a subscription still renders", async () => {
  const s = await runProvider(manualProvider, []);
  expect(s.status).toBe("ok");
  expect(s.monthlyCost).toBeUndefined();
});

test("templates include ChatGPT and the Gemini app with official usage pages", () => {
  const ids = manualTemplates.map((t) => t.id);
  expect(ids).toEqual(expect.arrayContaining(["chatgpt", "gemini-app", "claude", "perplexity", "cursor", "copilot"]));
  for (const t of manualTemplates) expect(t.url).toMatch(/^https:\/\//);
});
