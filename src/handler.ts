import { check, liveDeps, type Deps } from "./check.js";
import { t, whyReply } from "./replies.js";
import { hashPhone, type Store } from "./state.js";
import type { FlagCode, Lang } from "./types.js";
import * as wa from "./whatsapp.js";
import type { Incoming } from "./whatsapp.js";

const YEAR = 365 * 86_400;
const WHY_TTL = 3600;

export interface HandlerDeps {
  store: Store;
  send: typeof wa.sendText;
  download: typeof wa.downloadImage;
  check: Deps;
  salt: string;
  allowed: Set<string>;
  dailyLimit: number;
  defaultLang: Lang;
}

export function liveHandlerDeps(store: Store): HandlerDeps {
  // One-click deploys may not set a salt; the app secret is just as private.
  const salt = process.env.PHONE_HASH_SALT || process.env.WHATSAPP_APP_SECRET;
  if (!salt) throw new Error("PHONE_HASH_SALT or WHATSAPP_APP_SECRET is required");
  return {
    store,
    send: wa.sendText,
    download: wa.downloadImage,
    check: liveDeps,
    salt,
    allowed: new Set((process.env.ALLOWED_NUMBERS ?? "").split(",").map((n) => n.replace(/\D/g, "")).filter(Boolean)),
    defaultLang: process.env.DEFAULT_LANGUAGE === "hi" ? "hi" : "en",
    dailyLimit: Number(process.env.DAILY_LIMIT || 30),
  };
}

const COMMANDS: Record<string, "hi" | "en" | "why" | "stop" | "hello"> = {
  hindi: "hi", "हिंदी": "hi", "हिन्दी": "hi",
  english: "en", "अंग्रेज़ी": "en",
  why: "why", "क्यों": "why", "क्यूँ": "why",
  stop: "stop",
  hi: "hello", hello: "hello", hey: "hello", namaste: "hello", "नमस्ते": "hello",
};

export async function handleMessage(msg: Incoming, deps: HandlerDeps): Promise<void> {
  if (!deps.allowed.has(msg.from)) return;
  const { store } = deps;
  // WhatsApp redelivers webhooks; answer each message once.
  if (!(await store.claim(`seen:${msg.id}`, 86_400))) return;

  const user = hashPhone(msg.from, deps.salt);
  const key = { lang: `lang:${user}`, welcomed: `welcomed:${user}`, why: `why:${user}`, count: `count:${user}:${new Date().toISOString().slice(0, 10)}` };
  const reply = (body: string) => deps.send(msg.phoneNumberId, msg.from, body);
  const saved = await store.get(key.lang);
  let lang: Lang = saved === "hi" || saved === "en" ? saved : deps.defaultLang;

  const command = msg.type === "text" ? COMMANDS[msg.text.trim().toLowerCase().replace(/[.!?]+$/, "")] : undefined;
  if (command === "stop") {
    await store.del(key.lang, key.welcomed, key.why, key.count);
    return reply(t.stopped[lang]);
  }

  const firstTime = await store.claim(key.welcomed, YEAR);
  if (command === "hi" || command === "en") {
    lang = command;
    await store.set(key.lang, lang, YEAR);
  }
  if (firstTime) await reply(t.welcome[lang]);

  if (command === "hi" || command === "en") return reply(t.languageSet[lang]);
  if (command === "hello") return firstTime ? undefined : reply(t.onlyChecks[lang]);
  if (command === "why") {
    const saved = await store.get(key.why);
    return reply(whyReply(lang, saved ? (saved.split(",") as FlagCode[]) : []));
  }

  if (msg.type !== "text" && msg.type !== "image") return reply(t.unsupported[lang]);
  if ((await store.incr(key.count, 2 * 86_400)) > deps.dailyLimit) return reply(t.limit[lang]);

  const started = Date.now();
  try {
    const image = msg.type === "image" && msg.mediaId ? await deps.download(msg.mediaId) : undefined;
    const result = await check(msg.text, image, lang, deps.check);
    if (result.kind === "not_a_check") return reply(t.onlyChecks[lang]);
    await store.set(key.why, result.flags.join(","), WHY_TTL);
    await reply(result.reply);
    log({ user, verdict: result.verdict, flags: result.flags, ms: Date.now() - started });
  } catch (error) {
    // Name and status only: error messages can echo message content.
    log({ user, error: (error as Error).name, status: (error as { status?: number }).status, ms: Date.now() - started });
    await reply(t.failed[lang]);
  }
}

function log(entry: Record<string, unknown>): void {
  console.log(JSON.stringify({ at: new Date().toISOString(), ...entry }));
}
