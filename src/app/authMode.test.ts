import { authCandidates } from "./authMode";
import type { AccountConfig } from "../providers/registry";

const claude: AccountConfig = { id: "claude-1", providerId: "claude", auth: { type: "claude_cli" }, enabled: true };
const app = { type: "app_oauth", provider: "claude", account: "claude-1" };

test("auto tries the app session first, then the CLI login", () => {
  expect(authCandidates({ ...claude, authMode: "auto" })).toEqual([app, { type: "claude_cli" }]);
  expect(authCandidates(claude)).toEqual([app, { type: "claude_cli" }]); // auto is the default
});

test("cli and app modes use one source", () => {
  expect(authCandidates({ ...claude, authMode: "cli" })).toEqual([{ type: "claude_cli" }]);
  expect(authCandidates({ ...claude, authMode: "app" })).toEqual([app]);
});

test("providers without app login keep their own source", () => {
  const or: AccountConfig = { id: "o", providerId: "openrouter", auth: { type: "keyring", key: "openrouter:o" }, enabled: true };
  expect(authCandidates({ ...or, authMode: "app" })).toEqual([or.auth]);
});
