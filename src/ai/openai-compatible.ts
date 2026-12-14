import type { AiProvider, JsonRequest } from "./provider.js";

export interface ProviderConfig {
  baseUrl: string;
  apiKey: string;
  models: Record<JsonRequest["role"], string>;
  /** Extra request fields a model needs, such as how much to "think". */
  extras: (model: string) => Record<string, unknown>;
  maxWaitSeconds: number;
}

export class AiError extends Error {
  override name = "AiError";
  constructor(public status: number) {
    // No response body: it can echo the message being checked.
    super(`AI request failed: HTTP ${status}`);
  }
}

export function openAiCompatible(config: ProviderConfig): AiProvider {
  return {
    async json({ role, system, user, image, schemaName, schema }) {
      const model = config.models[role];
      const content = image
        ? [
            { type: "text", text: user },
            { type: "image_url", image_url: { url: `data:${image.mediaType};base64,${image.data.toString("base64")}` } },
          ]
        : user;
      const body = JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, { role: "user", content }],
        response_format: { type: "json_schema", json_schema: { name: schemaName, strict: true, schema } },
        max_completion_tokens: 2000,
        temperature: 0.2,
        ...config.extras(model),
      });

      for (let attempt = 0; ; attempt++) {
        const res = await fetch(`${config.baseUrl}/chat/completions`, {
          method: "POST",
          headers: { authorization: `Bearer ${config.apiKey}`, "content-type": "application/json" },
          body,
          signal: AbortSignal.timeout(25_000),
        });
        if (res.ok) {
          const reply = (await res.json()) as { choices?: { message?: { content?: string } }[] };
          return JSON.parse(reply.choices?.[0]?.message?.content ?? "");
        }
        // Free tiers rate limit by the minute: wait once or twice if it's short.
        const wait = Number(res.headers.get("retry-after") ?? 2);
        const retryable = res.status === 429 || res.status >= 500;
        if (!retryable || attempt >= 2 || wait > config.maxWaitSeconds) throw new AiError(res.status);
        await new Promise((resolve) => setTimeout(resolve, wait * 1000));
      }
    },
  };
}
