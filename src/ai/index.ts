import { openAiCompatible } from "./openai-compatible.js";
import type { AiProvider } from "./provider.js";

export const PROVIDERS = {
  groq: {
    baseUrl: "https://api.groq.com/openai/v1",
    keyName: "GROQ_API_KEY",
    // The screenshot model is a Groq "preview" model; override with SEE_MODEL if it is retired.
    models: { read: "openai/gpt-oss-20b", see: "qwen/qwen3.8-27b", judge: "openai/gpt-oss-120b" },
    extras: (model: string): Record<string, unknown> =>
      model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low", include_reasoning: false }
        : model.startsWith("qwen/") ? { reasoning_effort: "none" }
        : {},
  },
};

export function modelsFor(env: NodeJS.ProcessEnv | Record<string, string> = process.env) {
  const base = PROVIDERS.groq.models;
  return { read: env.READ_MODEL || base.read, see: env.SEE_MODEL || base.see, judge: env.JUDGE_MODEL || base.judge };
}

export function defaultProvider(): AiProvider {
  const name = (process.env.AI_PROVIDER || "groq") as keyof typeof PROVIDERS;
  const preset = PROVIDERS[name];
  if (!preset) throw new Error(`Unknown AI_PROVIDER "${name}"`);
  const apiKey = process.env[preset.keyName];
  if (!apiKey) throw new Error(`${preset.keyName} is required`);
  return openAiCompatible({
    baseUrl: preset.baseUrl,
    apiKey,
    models: modelsFor(),
    extras: preset.extras,
    maxWaitSeconds: Number(process.env.AI_MAX_WAIT_SECONDS || 8),
  });
}
