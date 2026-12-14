import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { normalisePhone } from "../scripts/helpers.js";
import { check, type Deps } from "../src/check.js";
import { runChecks, type Services } from "../src/checks.js";
import { inspectHost } from "../src/domains.js";
import { handleMessage, type HandlerDeps } from "../src/handler.js";
import { expand, isPublicAddress, toUrl } from "../src/links.js";
import { openAiCompatible } from "../src/ai/openai-compatible.js";
import { extract } from "../src/reader.js";
import { redact } from "../src/redact.js";
import { hashPhone, memoryStore } from "../src/state.js";
import { decide } from "../src/verdict.js";
import { validSignature } from "../src/whatsapp.js";

const offline: Services = { expand: async (u) => u, reputation: async () => "not_listed", ageDays: async () => 2000 };

describe("lookalike domains", () => {
  it.each(["ffacebook-security.com", "paypa1.com", "hdfc-bank-kyc.in", "faceb00k.com", "arnazon.in", "secureicicibank.net", "paypal.com.verify-user.xyz", "xn--pypal-4ve.com"])(
    "flags %s", (host) => expect(inspectHost(host).flags).toContain("lookalike_domain"));
  it.each(["facebook.com", "www.hdfcbank.com", "netbanking.hdfc.bank.in", "amazon.in", "incometax.gov.in", "example.com", "wikipedia.org", "thehindu.com"])(
    "leaves %s alone", (host) => expect(inspectHost(host).flags).not.toContain("lookalike_domain"));
});

describe("redaction", () => {
  it("hides codes, cards and accounts", () => {
    expect(redact("Your OTP is 482913")).not.toContain("482913");
    expect(redact("card 4111 1111 1111 1111")).not.toContain("4111");
    expect(redact("a/c 50100123456789")).not.toContain("50100123456789");
    expect(redact("आपका ओटीपी ४८२९१३ है")).not.toContain("४८२९१३");
  });
  it("keeps links, sender addresses and amounts", () => {
    const text = "Pay Rs 49999 at http://sbi-123456.example.com/x, mail help@paypa1-2024.com";
    expect(redact(text)).toBe(text);
  });
});

describe("links", () => {
  it("refuses private addresses", () => {
    for (const a of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "192.168.1.1", "::1", "::ffff:127.0.0.1", "fd00::1"]) expect(isPublicAddress(a)).toBe(false);
    expect(isPublicAddress("8.8.8.8")).toBe(true);
  });
  it("never visits an ordinary site", async () => {
    expect((await expand(toUrl("https://example.invalid/reset")!)).href).toBe("https://example.invalid/reset");
  });
});

describe("checks and verdict", () => {
  it("flags a sender that isn't the claimed brand's", async () => {
    const report = await runChecks({ text: "From: security@ffacebook-security.com", claimedBrand: "Facebook" }, offline);
    expect(report.flags).toEqual(expect.arrayContaining(["lookalike_domain", "brand_mismatch"]));
  });
  it("lets code overrule the model", async () => {
    const bad = await runChecks({ text: "http://example.com" }, { ...offline, reputation: async () => "bad" });
    expect(decide("looks_fine", bad, false)).toBe("likely_scam");
    const unchecked = await runChecks({ text: "http://example.com" }, { ...offline, reputation: async () => "unavailable" });
    expect(decide("looks_fine", unchecked, false)).toBe("not_sure");
    expect(decide("looks_fine", { links: [], flags: [] }, true)).toBe("not_sure");
  });
  it("replaces the model's wording when overruled", async () => {
    const deps: Deps = {
      extract: async () => ({ is_check_request: true, unreadable: false, claimed_brand: "", sender_emails: [], links: [], screenshot_text: "" }),
      judge: async () => ({ verdict: "looks_fine", reason: "All good.", signals: [] }),
      services: { ...offline, reputation: async () => "bad" },
    };
    const result = await check("see http://example.com", undefined, "en", deps);
    expect(result.kind === "verdict" && result.reply).toContain("Likely scam");
    expect(result.kind === "verdict" && result.reply).not.toContain("All good");
  });
});

describe("conversation", () => {
  const setup = () => {
    const sent: string[] = [];
    const deps: HandlerDeps = {
      store: memoryStore(), salt: "s", allowed: new Set(["911111111111"]), dailyLimit: 5, defaultLang: "en",
      send: async (_id, _to, body) => void sent.push(body),
      download: async () => { throw new Error("unused"); },
      check: {
        extract: async () => ({ is_check_request: true, unreadable: false, claimed_brand: "", sender_emails: [], links: [], screenshot_text: "" }),
        judge: async () => ({ verdict: "likely_scam", reason: "It asks for your OTP.", signals: ["asks_secret"] }),
        services: offline,
      },
    };
    let n = 0;
    const say = (text: string, from = "911111111111") => handleMessage({ id: `m${n++}`, from, phoneNumberId: "p", type: "text", text }, deps);
    return { sent, deps, say };
  };

  it("ignores strangers", async () => {
    const { sent, say } = setup();
    await say("hello", "922222222222");
    expect(sent).toEqual([]);
  });
  it("welcomes, checks, explains, switches language and forgets", async () => {
    const { sent, deps, say } = setup();
    await say("share your OTP now");
    expect(sent[0]).toContain("Scam Check");
    expect(sent[1]).toContain("Likely scam");
    await say("why");
    expect(sent[2]).toContain("OTP");
    await say("Hindi");
    await say("share your OTP now");
    expect(sent[4]).toContain("धोखा");
    await say("STOP");
    expect(await deps.store.get(`lang:${hashPhone("911111111111", "s")}`)).toBeNull();
  });
  it("answers a redelivered message once", async () => {
    const { sent, deps } = setup();
    const msg = { id: "same", from: "911111111111", phoneNumberId: "p", type: "text", text: "hi" };
    await handleMessage(msg, deps);
    await handleMessage(msg, deps);
    expect(sent).toHaveLength(1);
  });
});

describe("plumbing", () => {
  it("checks the webhook signature", () => {
    const good = `sha256=${createHmac("sha256", "k").update("body").digest("hex")}`;
    expect(validSignature("body", good, "k")).toBe(true);
    expect(validSignature("tampered", good, "k")).toBe(false);
    expect(validSignature("body", undefined, "k")).toBe(false);
  });
  it("normalises phone numbers", () => {
    expect(normalisePhone("98765 43210")).toBe("919876543210");
    expect(normalisePhone("+1 (415) 555-0100")).toBe("14155550100");
    expect(normalisePhone("12345")).toBeNull();
  });
});

describe("AI provider", () => {
  afterEach(() => vi.unstubAllGlobals());
  const facts = { is_check_request: true, unreadable: false, claimed_brand: "", sender_emails: [], links: [], screenshot_text: "hi" };
  const provider = openAiCompatible({ baseUrl: "https://ai.test", apiKey: "k", models: { read: "r", see: "s", judge: "j" }, extras: () => ({}), maxWaitSeconds: 1 });
  const ok = () => Response.json({ choices: [{ message: { content: JSON.stringify(facts) } }] });

  it("sends screenshots to the vision model with a strict schema, and retries a short rate limit", async () => {
    const calls: any[] = [];
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      calls.push(JSON.parse(init.body as string));
      return calls.length === 1 ? new Response("", { status: 429, headers: { "retry-after": "0" } }) : ok();
    });
    expect(await extract("", { data: Buffer.from("x"), mediaType: "image/png" }, provider)).toEqual(facts);
    expect(calls).toHaveLength(2);
    expect(calls[0].model).toBe("s");
    expect(calls[0].response_format.json_schema.schema.additionalProperties).toBe(false);
  });
  it("gives up on a long wait without leaking the response", async () => {
    vi.stubGlobal("fetch", async () => new Response("secret message", { status: 429, headers: { "retry-after": "3600" } }));
    await expect(extract("x", undefined, provider)).rejects.toThrow(/^AI request failed: HTTP 429$/);
  });
  it("still warns about a bad link when the AI is down", async () => {
    const down = async () => { throw new Error("down"); };
    const result = await check("see http://example.com", undefined, "en", { extract: down, judge: down, services: { ...offline, reputation: async () => "bad" } });
    expect(result.kind === "verdict" && result.verdict).toBe("likely_scam");
  });
});
