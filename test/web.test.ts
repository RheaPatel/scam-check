import { Hono } from "hono";
import { describe, expect, it } from "vitest";
import type { Deps } from "../src/check.js";
import type { Services } from "../src/checks.js";
import { memoryStore } from "../src/state.js";
import { addWebRoutes, powZeros, type WebDeps } from "../src/web.js";
import { page } from "../src/web-page.js";

const offline: Services = { expand: async (u) => u, reputation: async () => "not_listed", ageDays: async () => 2000 };
const facts = (unreadable = false) => async () =>
  ({ is_check_request: true, links: [], sender_emails: [], claimed_brand: null, screenshot_text: "", unreadable }) as never;
const scamCheck: Deps = {
  extract: facts(),
  judge: async () => ({ verdict: "likely_scam", reason: "It asks for your OTP.", signals: ["asks_secret"] }) as never,
  services: offline,
};

function app(check = scamCheck, perVisitor = 5) {
  const store = memoryStore();
  const deps: WebDeps = { store: () => store, check, salt: "s", perVisitor, perDay: 100, powBits: 4 };
  const a = new Hono();
  addWebRoutes(a, () => deps);
  return a;
}
const H = { "content-type": "application/json", "x-forwarded-for": "1.2.3.4" };
async function solved(a: Hono) {
  const { token, bits } = await (await a.request("/api/challenge", { method: "POST", headers: H })).json();
  let i = 0;
  while (powZeros(token, String(i)) < bits) i++;
  return { token, nonce: String(i) };
}
const post = async (a: Hono, body: Record<string, unknown>, proof?: object) =>
  a.request("/api/check", { method: "POST", headers: H, body: JSON.stringify({ ...body, ...(proof ?? (await solved(a))) }) });

describe("web checker", () => {
  it("serves the page", async () => expect(await (await app().request("/try")).text()).toContain("Scam Check"));

  it("page script is valid JavaScript", () => {
    const js = page.split("<script>")[1].split("</script>")[0];
    expect(() => new Function(js)).not.toThrow();
  });

  it("returns a structured verdict", async () => {
    const j = await (await post(app(), { text: "Send your OTP now" })).json();
    expect(j.verdict).toBe("likely_scam");
    expect(j.reason).toBe("It asks for your OTP.");
    expect(j.advice).toContain("Don't click");
    expect(j.signs.join(" ")).toContain("OTP");
    expect(j.note).toContain("Never share");
  });

  it("rejects empty input", async () => expect((await post(app(), { text: " " })).status).toBe(400));

  it("limits each visitor", async () => {
    const a = app(scamCheck, 1);
    expect((await post(a, { text: "x" })).status).toBe(200);
    expect((await post(a, { text: "x" })).status).toBe(429);
  });

  it("says so without advice when it can't read", async () => {
    const j = await (await post(app({ ...scamCheck, extract: facts(true), judge: async () => ({ verdict: "not_sure", reason: "?", signals: [] }) as never }), { text: "a.png" })).json();
    expect(j.verdict).toBe("unchecked");
    expect(j.reason).toContain("read that");
    expect(j.advice).toBeUndefined();
  });
});

describe("bot protection", () => {
  it("needs a solved challenge", async () => {
    const a = app();
    expect((await post(a, { text: "x" }, { token: "", nonce: "" })).status).toBe(403);
  });

  it("uses each challenge once", async () => {
    const a = app();
    const proof = await solved(a);
    expect((await post(a, { text: "x" }, proof)).status).toBe(200);
    expect((await post(a, { text: "x" }, proof)).status).toBe(403);
  });

  it("ties the challenge to the visitor", async () => {
    const a = app();
    const proof = await solved(a);
    const r = await a.request("/api/check", { method: "POST", headers: { ...H, "x-forwarded-for": "9.9.9.9" }, body: JSON.stringify({ text: "x", ...proof }) });
    expect(r.status).toBe(403);
  });

  it("blocks other sites and the honeypot", async () => {
    const a = app();
    const r = await a.request("/api/check", { method: "POST", headers: { ...H, origin: "https://evil.example", host: "scam.example" }, body: "{}" });
    expect(r.status).toBe(403);
    expect((await post(a, { text: "x", website: "spam" })).status).toBe(400);
  });
});

describe("what was checked", () => {
  it("cites a public source for each fact and never links the suspicious site", async () => {
    const { checkedItems } = await import("../src/web.js");
    const items = checkedItems([{ host: "hdfc-kyc.top", domain: "hdfc-kyc.top", official: false, imitates: "HDFC Bank", flags: [], url: "https://hdfc-kyc.top/x", source: "link", ageDays: 3, reputation: "unavailable", expandedFrom: "https://bit.ly/x" }], true);
    const link = items.find((i) => i.title === "Link hdfc-kyc.top")!;
    expect(link.facts.map((f) => f.text).join("|")).toMatch(/bit\.ly actually goes to hdfc-kyc\.top\|Looks like HDFC Bank, but their real address is hdfcbank\.com\|Website registered 3 days ago/);
    const hrefs = link.facts.flatMap((f) => (f.source ? [f.source.href] : []));
    expect(hrefs).toContain("https://lookup.icann.org/en/lookup?name=hdfc-kyc.top");
    expect(hrefs.some((h) => h.startsWith("https://transparencyreport.google.com/"))).toBe(true);
    expect(hrefs.some((h) => h.startsWith("https://hdfc-kyc.top"))).toBe(false);
  });
});

describe("author line", () => {
  it("comes from settings and is escaped", async () => {
    const { authorFromEnv, renderPage } = await import("../src/web-page.js");
    const html = renderPage(authorFromEnv({ SITE_AUTHOR: "A <b>", SITE_LINKS: "LinkedIn|https://x.example/in/a,Bad|javascript:alert(1)" }));
    expect(html).toContain("Made by <b>A &#60;b&#62;</b>");
    expect(html).toContain('href="https://x.example/in/a"');
    expect(html).not.toContain("javascript:");
    expect(renderPage()).not.toContain("Made by");
  });
});

describe("extension origin", () => {
  it("allows the extension, optionally only listed IDs", async () => {
    const { allowedOrigin } = await import("../src/web.js");
    expect(allowedOrigin("chrome-extension://abc", "site.example", "")).toBe(true);
    expect(allowedOrigin("chrome-extension://abc", "site.example", "abc,def")).toBe(true);
    expect(allowedOrigin("chrome-extension://zzz", "site.example", "abc")).toBe(false);
    expect(allowedOrigin("https://evil.example", "site.example", "")).toBe(false);
  });
});
