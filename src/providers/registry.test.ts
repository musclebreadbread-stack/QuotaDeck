import { fetchAccount, type AccountConfig, type ProviderDef } from "./registry";
import type { FetchOutcome } from "../core/bridge";

const def: ProviderDef = {
  id: "t", kind: "subscription", displayName: { ko: "t", en: "t" }, minIntervalSec: 0,
  defaultAuth: { type: "none" },
  request: () => [{ source: { type: "none" }, method: "GET", url: "https://x" }],
  parse: (r, ctx) => ({ providerId: "t", accountId: ctx.account.id, status: "ok", fetchedAt: ctx.now.toISOString(), plan: JSON.parse(r[0].body).plan }),
};
const acct: AccountConfig = { id: "a", providerId: "t", auth: { type: "none" }, enabled: true };
const run = (o: FetchOutcome) => fetchAccount(def, acct, async () => o);

test("missing credential file becomes auth_required, not a crash", async () => {
  const s = await run({ ok: false, err: { kind: "NoCredentials" } });
  expect(s.status).toBe("auth_required");
  expect(s.message).toBe("error.no_credentials");
});

test("expired token becomes auth_required with expired message", async () => {
  expect((await run({ ok: false, err: { kind: "Expired" } })).message).toBe("error.expired");
});

test("network failure is transient", async () => {
  const s = await run({ ok: false, err: { kind: "Network", detail: "x" } });
  expect(s.transient).toBe(true);
});

test("429 is transient, 401 is auth_required", async () => {
  expect((await run({ ok: true, res: { status: 429, body: "" } })).transient).toBe(true);
  expect((await run({ ok: true, res: { status: 401, body: "" } })).status).toBe("auth_required");
});

test("parser exception becomes unexpected_response", async () => {
  const s = await run({ ok: true, res: { status: 200, body: "not json" } });
  expect(s.status).toBe("error");
  expect(s.message).toBe("error.unexpected_response");
});

test("2xx goes through the parser", async () => {
  expect((await run({ ok: true, res: { status: 200, body: '{"plan":"max"}' } })).plan).toBe("max");
});
