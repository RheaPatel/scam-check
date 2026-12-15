// Web version of the bot: paste a message or upload a screenshot, get the same verdict.
// No login, so it is protected by a signed one-time challenge with a small proof of work,
// a same-origin check, a honeypot field, and per-visitor and daily limits.
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { Context, Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { check, liveDeps, type Deps } from "./check.js";
import type { LinkReport } from "./checks.js";
import { brands } from "./brands.js";
import { advice, flagLines, t } from "./replies.js";
import { hashPhone, type Store } from "./state.js";
import type { Image, Lang } from "./types.js";
import { authorFromEnv, renderPage } from "./web-page.js";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;
const DAY = 86_400;
const CHALLENGE_TTL = 600;

export interface WebDeps {
  store: () => Store;
  check: Deps;
  salt: string;
  perVisitor: number;
  perDay: number;
  /** Leading zero bits the browser must find; about 2^bits hashes of work. */
  powBits: number;
}

export function liveWebDeps(store: () => Store): WebDeps {
  return {
    store,
    check: liveDeps,
    salt: process.env.PHONE_HASH_SALT || process.env.WHATSAPP_APP_SECRET || "scam-check",
    perVisitor: Number(process.env.WEB_LIMIT_PER_VISITOR || 20),
    perDay: Number(process.env.WEB_LIMIT_PER_DAY || 200),
    powBits: Number(process.env.WEB_POW_BITS || 16),
  };
}

const couldNot: Record<"read" | "link" | "tell" | "notCheck", Record<Lang, string>> = {
  read: { en: "I couldn't read that. Paste the message text, or paste or attach the screenshot image itself.", hi: "मैं इसे पढ़ नहीं पाया। संदेश का टेक्स्ट या स्क्रीनशॉट की तस्वीर डालें।" },
  link: { en: "I wasn't able to check the link, so I can't say whether this is a scam.", hi: "मैं लिंक की जाँच नहीं कर पाया, इसलिए नहीं कह सकता कि यह धोखा है या नहीं।" },
  tell: { en: "I wasn't able to check this, so I can't say whether it's a scam.", hi: "मैं इसकी जाँच नहीं कर पाया, इसलिए नहीं कह सकता कि यह धोखा है या नहीं।" },
  notCheck: { en: "I only check messages for scams. Paste the message, link or a screenshot.", hi: "मैं सिर्फ़ संदेशों में धोखे की जाँच करता हूँ। संदेश, लिंक या स्क्रीनशॉट डालें।" },
};

const visitorOf = (c: Context, salt: string) =>
  hashPhone(`web:${(c.req.header("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown"}`, salt);

const sign = (data: string, salt: string) => createHmac("sha256", `challenge:${salt}`).update(data).digest("base64url");

/** Counts leading zero bits of sha256(token + nonce). */
export function powZeros(token: string, nonce: string): number {
  const h = createHash("sha256").update(token + nonce).digest();
  let bits = 0;
  for (const byte of h) {
    if (byte === 0) { bits += 8; continue; }
    bits += Math.clz32(byte) - 24;
    break;
  }
  return bits;
}

/** A token is id.issuedAt.bits.signature, tied to the visitor. */
export function issueChallenge(visitor: string, salt: string, bits: number, now = Date.now()): string {
  const body = `${randomBytes(12).toString("base64url")}.${Math.floor(now / 1000)}.${bits}`;
  return `${body}.${sign(`${body}.${visitor}`, salt)}`;
}

export function challengeOk(token: string, nonce: string, visitor: string, salt: string, now = Date.now()): { ok: boolean; id?: string } {
  const parts = token.split(".");
  if (parts.length !== 4 || nonce.length > 32) return { ok: false };
  const [id, issued, bits, sig] = parts;
  const want = Buffer.from(sign(`${id}.${issued}.${bits}.${visitor}`, salt));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return { ok: false };
  if (now / 1000 - Number(issued) > CHALLENGE_TTL) return { ok: false };
  return { ok: powZeros(token, nonce) >= Number(bits), id };
}

/** This site, or the Scam Check browser extension (any, or only the IDs in WEB_EXTENSION_IDS). */
export function allowedOrigin(origin: string | undefined, host: string | undefined, extensionIds = process.env.WEB_EXTENSION_IDS): boolean {
  if (!origin) return true; // Non-browser clients still need a solved challenge.
  try {
    const url = new URL(origin);
    if (url.protocol === "chrome-extension:") {
      const ids = (extensionIds ?? "").split(",").map((x) => x.trim()).filter(Boolean);
      return !ids.length || ids.includes(url.host);
    }
    return url.host === host;
  } catch {
    return false;
  }
}

const sameOrigin = (c: Context) => allowedOrigin(c.req.header("origin"), c.req.header("host"));

/** One looked-up fact, with the public page where anyone can confirm it. Never links to the suspicious site itself. */
export interface Fact { text: string; source?: { label: string; href: string } }
export interface CheckedItem { title: string; facts: Fact[] }

const enc = encodeURIComponent;
const icann = (domain: string) => ({ label: "ICANN lookup", href: `https://lookup.icann.org/en/lookup?name=${enc(domain)}` });
const google = (url: string) => ({ label: "Google Safe Browsing", href: `https://transparencyreport.google.com/safe-browsing/search?url=${enc(url)}` });

function ageText(days: number): string {
  if (days < 30) return `Website registered ${days} day${days === 1 ? "" : "s"} ago`;
  if (days < 365) return `Website registered about ${Math.round(days / 30)} months ago`;
  const years = Math.floor(days / 365);
  return `Website registered over ${years} year${years > 1 ? "s" : ""} ago`;
}

/** Exactly what was looked up, for the "What I checked" section. */
export function checkedItems(links: LinkReport[], hadImage: boolean): CheckedItem[] {
  const items: CheckedItem[] = [];
  if (hadImage) items.push({ title: "Screenshot", facts: [{ text: "Read the text in it with AI" }] });
  for (const l of links) {
    const facts: Fact[] = [];
    if (l.expandedFrom) facts.push({ text: `Short link ${new URL(l.expandedFrom).host} actually goes to ${l.host}` });
    const brand = l.imitates ? brands.find((b) => b.name === l.imitates) : undefined;
    if (l.official) facts.push({ text: l.imitates ? `Real ${l.imitates} website` : "Known official website" });
    else if (brand) facts.push({ text: `Looks like ${brand.name}, but their real address is ${brand.domains[0]}`, source: { label: brand.domains[0], href: `https://${brand.domains[0]}` } });
    if (l.ageDays != null) facts.push({ text: ageText(l.ageDays), source: icann(l.domain) });
    else if (!l.official) facts.push({ text: "Registration date not found", source: icann(l.domain) });
    if (l.source === "link") {
      const g = google(l.url);
      if (l.reputation === "bad") facts.push({ text: "On Google's list of dangerous sites", source: g });
      else if (l.reputation === "not_listed") facts.push({ text: "Not on Google's list of dangerous sites", source: g });
      else if (!l.official) facts.push({ text: "Not checked against Google's dangerous-site list. You can check it yourself", source: g });
    }
    items.push({ title: `${l.source === "email_sender" ? "Sender address" : "Link"} ${l.host}`, facts });
  }
  if (!links.length) items.push({ title: "Links", facts: [{ text: "No links or sender addresses found to look up" }] });
  items.push({ title: "Scam tricks", facts: [{ text: "AI looked for urgency or threats, requests for money, OTPs or passwords, prizes and remote-access apps" }] });
  return items;
}

export function addWebRoutes(app: Hono, deps: () => WebDeps) {
  // Always serve the latest page: an old cached copy would fail the challenge.
  app.get("/try", (c) => c.html(renderPage(authorFromEnv()), 200, { "cache-control": "no-cache" }));

  app.post("/api/challenge", (c) => {
    if (!sameOrigin(c)) return c.json({ error: "Forbidden." }, 403);
    const d = deps();
    return c.json({ token: issueChallenge(visitorOf(c, d.salt), d.salt, d.powBits), bits: d.powBits });
  });

  app.post("/api/check", bodyLimit({ maxSize: 6 * 1024 * 1024 }), async (c) => {
    if (!sameOrigin(c)) return c.json({ error: "Forbidden." }, 403);
    let body: { text?: unknown; image?: unknown; imageType?: unknown; lang?: unknown; token?: unknown; nonce?: unknown; website?: unknown };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "Bad request." }, 400);
    }
    // Honeypot: a hidden field people never fill in.
    if (body.website) return c.json({ error: "Bad request." }, 400);

    const d = deps();
    const store = d.store();
    const visitor = visitorOf(c, d.salt);
    const proof = challengeOk(String(body.token ?? ""), String(body.nonce ?? ""), visitor, d.salt);
    if (!proof.ok || !(await store.claim(`webtok:${proof.id}`, CHALLENGE_TTL))) {
      return c.json({ error: "This page was updated. Reload it (Cmd+Shift+R) and try again." }, 403);
    }

    const text = typeof body.text === "string" ? body.text.slice(0, 5000).trim() : "";
    const lang: Lang = body.lang === "hi" ? "hi" : "en";
    let image: Image | undefined;
    if (typeof body.image === "string" && body.image) {
      const type = TYPES.find((x) => x === body.imageType);
      if (!type) return c.json({ error: "Use a JPG, PNG, WebP or GIF screenshot." }, 400);
      image = { data: Buffer.from(body.image, "base64"), mediaType: type };
    }
    if (!text && !image) return c.json({ error: "Paste a message or add a screenshot." }, 400);

    const day = new Date().toISOString().slice(0, 10);
    if ((await store.incr(`web:${visitor}:${day}`, 2 * DAY)) > d.perVisitor) {
      return c.json({ error: "You've reached today's limit. Try again tomorrow." }, 429);
    }
    if ((await store.incr(`web:all:${day}`, 2 * DAY)) > d.perDay) {
      return c.json({ error: "Scam Check is busy today. Try again tomorrow." }, 429);
    }

    try {
      const result = await check(text, image, lang, d.check);
      if (result.kind === "not_a_check") return c.json({ verdict: "unchecked", reason: couldNot.notCheck[lang] });
      console.log(JSON.stringify({ web: "verdict", verdict: result.verdict, flags: result.flags }));
      // If the only problem is that it couldn't be read or checked, say so plainly: no verdict, no advice.
      const onlyUnchecked = result.flags.every((f) => f === "link_unchecked");
      if (result.verdict === "not_sure" && (result.unreadable || onlyUnchecked)) {
        const why = result.unreadable ? "read" : result.flags.length ? "link" : "tell";
        return c.json({ verdict: "unchecked", reason: couldNot[why][lang] });
      }
      // "Couldn't fully check the link" adds doubt without adding a reason once other signs exist.
      const flags = result.flags.length > 1 ? result.flags.filter((f) => f !== "link_unchecked") : result.flags;
      return c.json({
        verdict: result.verdict,
        reason: result.reason.replace(/\*/g, ""),
        advice: advice[result.verdict][lang],
        signs: flagLines(lang, flags),
        note: flags.includes("asks_secret") ? t.neverShare[lang] : undefined,
        checked: checkedItems(result.links, Boolean(image)),
      });
    } catch (e) {
      console.error(JSON.stringify({ web: "error", error: (e as Error).name }));
      return c.json({ error: "I couldn't check that just now. Don't act on it yet; try again in a few minutes." }, 502);
    }
  });
}
