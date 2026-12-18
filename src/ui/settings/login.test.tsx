import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { AppLoginDialog, type LoginDeps } from "./AppLoginDialog";
import { setupI18n } from "../../i18n";

beforeAll(() => setupI18n("ko"));

test("opens the provider page, then completes with the pasted code for this account", async () => {
  const deps: LoginDeps = {
    begin: vi.fn(async () => ({ authorize_url: "https://claude.ai/oauth/authorize?x", flow_id: "F1" })),
    complete: vi.fn(async () => undefined),
    openUrl: vi.fn(async () => undefined),
  };
  const onDone = vi.fn();
  render(<AppLoginDialog provider="claude" accountId="claude-1" deps={deps} onDone={onDone} onClose={() => undefined} />);
  fireEvent.click(screen.getByRole("button", { name: "로그인 페이지 열기" }));
  await waitFor(() => expect(deps.openUrl).toHaveBeenCalledWith("https://claude.ai/oauth/authorize?x"));
  fireEvent.change(screen.getByLabelText("받은 코드 또는 주소 붙여넣기"), { target: { value: "code#state" } });
  fireEvent.click(screen.getByRole("button", { name: "로그인 완료" }));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(deps.complete).toHaveBeenCalledWith("F1", "code#state", "claude-1");
});

test("a failed exchange shows the reason and lets the user start over", async () => {
  const deps: LoginDeps = {
    begin: async () => ({ authorize_url: "u", flow_id: "F" }),
    complete: async () => { throw "state mismatch"; },
    openUrl: async () => undefined,
  };
  render(<AppLoginDialog provider="codex" accountId="codex-1" deps={deps} onDone={() => undefined} onClose={() => undefined} />);
  fireEvent.click(screen.getByRole("button", { name: "로그인 페이지 열기" }));
  fireEvent.change(await screen.findByLabelText("받은 코드 또는 주소 붙여넣기"), { target: { value: "http://127.0.0.1:1455/auth/callback?code=x&state=bad" } });
  fireEvent.click(screen.getByRole("button", { name: "로그인 완료" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("state mismatch");
});

test("if the sign-in page can't be opened, the reason is shown instead of nothing happening", async () => {
  const deps: LoginDeps = {
    begin: async () => { throw "no app login for gemini"; },
    complete: async () => undefined,
    openUrl: async () => undefined,
  };
  render(<AppLoginDialog provider="claude" accountId="claude-1" deps={deps} onDone={() => undefined} onClose={() => undefined} />);
  fireEvent.click(screen.getByRole("button", { name: "로그인 페이지 열기" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("no app login for gemini");
});
