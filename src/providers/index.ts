import { registerProvider } from "./registry";
import { claudeProvider } from "./claude";
import { codexProvider } from "./codex";
import { geminiProvider } from "./gemini";
import { opencodeGoProvider } from "./opencodeGo";
import { openrouterProvider } from "./openrouter";
import { deepseekProvider } from "./deepseek";
import { ollamaProvider } from "./ollama";
import { manualProvider } from "./manual";

export const ALL_PROVIDERS = [
  claudeProvider, codexProvider, geminiProvider, opencodeGoProvider,
  openrouterProvider, deepseekProvider, ollamaProvider, manualProvider,
];

let done = false;
export function registerAll() {
  if (done) return;
  ALL_PROVIDERS.forEach(registerProvider);
  done = true;
}
