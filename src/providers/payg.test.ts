import { openrouterProvider } from "./openrouter";
import { deepseekProvider } from "./deepseek";
import { ollamaProvider } from "./ollama";
import { http, runProvider } from "./testkit";
import key from "./__fixtures__/openrouter.key.json";
import keyUnlimited from "./__fixtures__/openrouter.key-unlimited.json";
import credits from "./__fixtures__/openrouter.credits.json";
import deepseek from "./__fixtures__/deepseek.balance.json";
import ollama from "./__fixtures__/ollama.balance.json";
import ollamaLegacy from "./__fixtures__/ollama.legacy.json";

describe("OpenRouter", () => {
  test("spend is real usage from the key endpoint, not estimated", async () => {
    const s = await runProvider(openrouterProvider, [http(200, key), http(200, credits)]);
    expect(s.status).toBe("ok");
    expect(s.estimated).toBeFalsy();
    expect(s.spend!.month).toEqual({ amount: 0.2881945, currency: "USD" });
    expect(s.spend!.today).toEqual({ amount: 0.12, currency: "USD" });
  });

  test("account balance comes from credits when that endpoint answers", async () => {
    const s = await runProvider(openrouterProvider, [http(200, key), http(200, credits)]);
    expect(s.balance!.amount).toBeCloseTo(5.194141883, 6);
    expect(s.balance!.total).toBe(20);
  });

  test("without credits access the key limit_remaining is the balance", async () => {
    const s = await runProvider(openrouterProvider, [http(200, key), http(403, "")]);
    expect(s.status).toBe("ok");
    expect(s.balance).toEqual({ amount: 2.7118055, currency: "USD", total: 3 });
  });

  test("unlimited key without credits access has no balance", async () => {
    const s = await runProvider(openrouterProvider, [http(200, keyUnlimited), http(403, "")]);
    expect(s.balance).toBeUndefined();
    expect(s.spend!.week!.amount).toBe(1.5);
  });

  test("401 on the key is an invalid API key", async () => {
    const s = await runProvider(openrouterProvider, [http(401, "")]);
    expect(s.status).toBe("auth_required");
    expect(s.message).toBe("error.api_key_invalid");
  });
});

describe("DeepSeek", () => {
  test("keeps the response currency (CNY) and marks spend as estimated-from-balance", async () => {
    const s = await runProvider(deepseekProvider, [http(200, deepseek)]);
    expect(s.balance).toEqual({ amount: 110, currency: "CNY" });
    expect(deepseekProvider.estimateSpendFromBalance).toBe(true);
  });
});

describe("Ollama Cloud", () => {
  test("included allowance becomes a monthly window and purchased credits the balance", async () => {
    const s = await runProvider(ollamaProvider, [http(200, ollama)]);
    expect(s.windows).toEqual([expect.objectContaining({ id: "included", usedPct: 27.5, resetsAt: "2027-01-15T09:30:00.000Z" })]);
    expect(s.balance).toEqual({ amount: 25, currency: "USD" });
  });

  test("legacy plans map session and weekly remaining percent", async () => {
    const s = await runProvider(ollamaProvider, [http(200, ollamaLegacy)]);
    expect(s.windows!.map((w) => [w.id, w.usedPct])).toEqual([["session", 30], ["weekly", 60]]);
  });
});
