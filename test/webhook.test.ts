import { afterAll, describe, expect, it, vi } from "vitest";
import app from "../src/index.js";

describe("webhook", () => {
  vi.stubEnv("WHATSAPP_VERIFY_TOKEN", "v");
  vi.stubEnv("WHATSAPP_APP_SECRET", "s");
  afterAll(() => vi.unstubAllEnvs());

  it("answers Meta's verification only with the right token", async () => {
    const ok = await app.request("/webhook?hub.mode=subscribe&hub.verify_token=v&hub.challenge=42");
    expect(await ok.text()).toBe("42");
    expect((await app.request("/webhook?hub.mode=subscribe&hub.verify_token=no&hub.challenge=42")).status).toBe(403);
  });
  it("rejects unsigned posts", async () => {
    expect((await app.request("/webhook", { method: "POST", body: "{}" })).status).toBe(401);
  });
  it("names missing settings without revealing values", async () => {
    const page = await (await app.request("/")).text();
    expect(page).toContain("GROQ_API_KEY");
    expect(page).not.toContain("=");
  });
});
