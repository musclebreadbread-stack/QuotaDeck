import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { SettingsDialog, type SettingsDeps } from "./SettingsDialog";
import { defaultSettings, type Settings } from "../../core/settings";
import { setupI18n } from "../../i18n";
import { registerAll } from "../../providers";

beforeAll(() => {
  setupI18n("ko");
  registerAll();
});

function setup(initial?: Partial<Settings>) {
  let current: Settings = { ...defaultSettings("ko"), ...initial };
  const saved = new Set<string>();
  const deps: SettingsDeps = {
    secretHas: vi.fn(async (k) => saved.has(k)),
    secretSet: vi.fn(async (k) => { saved.add(k); }),
    secretDelete: vi.fn(async (k) => { saved.delete(k); }),
    copyText: vi.fn(async () => undefined),
    diagnostics: () => "diag",
  };
  const onChange = vi.fn((s: Settings) => { current = s; });
  const utils = render(<SettingsDialog settings={current} onChange={onChange} onClose={() => undefined} deps={deps} />);
  return { ...utils, deps, onChange, get: () => current };
}

test("saved API keys show 'saved' and never put the key in the DOM", async () => {
  const { deps, container } = setup({
    accounts: [{ id: "openrouter-1", providerId: "openrouter", auth: { type: "keyring", key: "openrouter:openrouter-1" }, enabled: true }],
  });
  fireEvent.click(screen.getByRole("tab", { name: "서비스" }));
  const input = await screen.findByLabelText("API 키");
  fireEvent.change(input, { target: { value: "sk-or-v1-SECRET" } });
  fireEvent.click(screen.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(deps.secretSet).toHaveBeenCalledWith("openrouter:openrouter-1", "sk-or-v1-SECRET"));
  await screen.findByText("저장됨");
  expect(container.innerHTML).not.toContain("SECRET");
  expect((screen.getByLabelText("API 키") as HTMLInputElement).value).toBe("");
});

test("changing the language reports new settings", () => {
  const { onChange } = setup();
  fireEvent.change(screen.getByLabelText("언어"), { target: { value: "en" } });
  expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ language: "en" }));
});

test("adding a manual subscription from a template creates a manual account", () => {
  const { onChange } = setup();
  fireEvent.click(screen.getByRole("tab", { name: "서비스" }));
  fireEvent.change(screen.getByLabelText("수동 구독 추가"), { target: { value: "gemini-app" } });
  fireEvent.click(screen.getAllByRole("button", { name: "추가" }).at(-1)!); // manual row is last
  const s: Settings = onChange.mock.calls.at(-1)![0];
  expect(s.accounts.at(-1)).toMatchObject({ providerId: "manual", extra: { template: "gemini-app" } });
});

test("invalid price-override JSON is rejected with a message", () => {
  const { onChange } = setup();
  fireEvent.click(screen.getByRole("tab", { name: "고급" }));
  fireEvent.change(screen.getByLabelText(/모델 단가 덮어쓰기/), { target: { value: "{not json" } });
  fireEvent.blur(screen.getByLabelText(/모델 단가 덮어쓰기/));
  expect(screen.getByText("JSON 형식이 올바르지 않습니다.")).toBeInTheDocument();
  expect(onChange).not.toHaveBeenCalled();
});
