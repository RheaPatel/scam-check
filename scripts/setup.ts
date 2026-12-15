// Guided setup: asks for keys, checks each one, deploys to Vercel and connects WhatsApp.
// Safe to run again; press Enter to keep a saved answer.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { fileURLToPath } from "node:url";
import { modelsFor, PROVIDERS } from "../src/ai/index.js";
import { webRisk } from "../src/reputation.js";
import { formatEnv, normalisePhone, parseEnv } from "./helpers.js";

process.chdir(fileURLToPath(new URL("..", import.meta.url)));

const env = existsSync(".env") ? parseEnv(readFileSync(".env", "utf8")) : {};
const save = () => {
  writeFileSync(".env", formatEnv(env), { mode: 0o600 });
  chmodSync(".env", 0o600);
};

let hidden = false;
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!hidden) process.stdout.write(chunk);
    done();
  },
});

async function prompt(question: string, secret = false): Promise<string> {
  const rl = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
  rl.on("SIGINT", () => process.exit(130));
  // readline redraws its own line, so it must be the one to print a visible question.
  if (secret) process.stdout.write(question);
  hidden = secret;
  const cancelled = () => {
    console.log('\nSetup stopped. Run "npm run setup" again; your answers are saved.');
    process.exit(1);
  };
  rl.once("close", cancelled);
  const answer = await rl.question(secret ? "" : question);
  rl.off("close", cancelled);
  hidden = false;
  rl.close();
  if (secret) {
    // Nothing shows while typing, so confirm what arrived without revealing it.
    process.stdout.write(answer ? `(received ${answer.trim().length} characters)\n` : "\n");
  }
  return answer.trim();
}

const yes = async (question: string) => !/^n/i.test(await prompt(`${question} [Y/n] `));
const heading = (title: string) => console.log(`\n=== ${title} ===`);

interface Field {
  key: string;
  label: string;
  help: string;
  secret?: boolean;
  optional?: boolean;
  check?: (value: string) => Promise<string | null>;
}

async function ask(field: Field): Promise<void> {
  // Saved answers are not asked again. To replace one: npm run setup -- --change
  if (env[field.key] && !process.argv.includes("--change")) return console.log(`\n✓ ${field.label}: already saved`);
  console.log(`\n${field.help}`);
  for (;;) {
    const keep = env[field.key] ? " (Enter keeps the saved one)" : field.optional ? " (Enter to skip)" : "";
    const value = (await prompt(`${field.label}${keep}: `, field.secret)) || env[field.key] || "";
    if (!value) {
      if (field.optional) return;
      continue;
    }
    const problem = await field.check?.(value).catch((e: Error) => e.message);
    if (problem) {
      console.log(`  ✗ ${problem}`);
      if (!(await yes("  Try again?"))) process.exit(1);
      delete env[field.key];
      continue;
    }
    env[field.key] = value;
    save();
    console.log("  ✓ saved");
    return;
  }
}

async function graph(path: string, token: string, body?: Record<string, string>): Promise<any> {
  const res = await fetch(`https://graph.facebook.com/${env.GRAPH_API_VERSION}/${path}`, {
    method: body ? "POST" : "GET",
    headers: { authorization: `Bearer ${token}` },
    body: body && new URLSearchParams(body),
    signal: AbortSignal.timeout(15_000),
  });
  const json = (await res.json()) as any;
  if (!res.ok) throw new Error(json.error?.message ?? `HTTP ${res.status}`);
  return json;
}

/** Runs the Vercel CLI. With `input`, the value goes to stdin so it never appears in a command line. */
function vercel(args: string[], input?: string): Promise<{ ok: boolean }> {
  return new Promise((resolve) => {
    const child = spawn("npx", ["--yes", "vercel@latest", ...args], {
      stdio: [input === undefined ? "inherit" : "pipe", "inherit", "inherit"],
      shell: process.platform === "win32",
    });
    child.stdin?.end(input);
    child.on("error", () => resolve({ ok: false }));
    child.on("close", (code) => resolve({ ok: code === 0 }));
  });
}

async function must(step: Promise<{ ok: boolean }>, what: string): Promise<void> {
  if (!(await step).ok) {
    console.log(`\n✗ ${what} failed. Read the message above, then run "npm run setup" again; your answers are saved.`);
    process.exit(1);
  }
}

async function isOurs(url: string): Promise<boolean> {
  try {
    const query = new URLSearchParams({ "hub.mode": "subscribe", "hub.verify_token": env.WHATSAPP_VERIFY_TOKEN!, "hub.challenge": "ping" });
    const res = await fetch(`${url}/webhook?${query}`, { signal: AbortSignal.timeout(15_000) });
    return res.ok && (await res.text()) === "ping";
  } catch {
    return false;
  }
}

async function main() {
  console.log("Scam Check setup. Keep the README open: it shows where to find each item.");
  env.GRAPH_API_VERSION ||= "v27.0";
  env.WHATSAPP_VERIFY_TOKEN ||= randomBytes(16).toString("hex");
  env.PHONE_HASH_SALT ||= randomBytes(32).toString("hex");
  env.VERCEL_PROJECT ||= `scam-check-${randomBytes(3).toString("hex")}`;

  heading("1 of 4: AI (reads the messages, free)");
  await ask({
    key: "GROQ_API_KEY", label: "Groq API key", secret: true,
    help: "Sign up at https://console.groq.com (no card needed) and create a key under API Keys.",
    check: async (key) => {
      if (!key.startsWith("gsk_")) return "Groq keys start with gsk_. Copy the key again and paste it once (Cmd+V), then press Enter.";
      const res = await fetch(`${PROVIDERS.groq.baseUrl}/models`, { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(15_000) });
      if (res.status === 401) return "Groq rejected the key. Create a new one and copy it with the Copy button.";
      if (!res.ok) return `Groq answered with an error (HTTP ${res.status}). Try again in a minute.`;
      const available = new Set(((await res.json()) as { data: { id: string }[] }).data.map((m) => m.id));
      const missing = Object.values(modelsFor(env)).filter((m) => !available.has(m));
      return missing.length ? `Groq no longer offers: ${missing.join(", ")}. See "If a model is retired" in the README.` : null;
    },
  });
  console.log("  Tip: for extra privacy, turn on Zero Data Retention under Settings > Data Controls in Groq.");
  await ask({
    key: "WEB_RISK_API_KEY", label: "Google Web Risk key", secret: true, optional: true,
    help: "Optional: Google asks for a card even though family use is free. Checks links against Google's list of dangerous sites (README step 3).\nWithout it, a message with an unfamiliar link can never be marked 'looks fine'.",
    check: async (key) =>
      (await webRisk("http://testsafebrowsing.appspot.com/s/phishing.html", key)) === "unavailable"
        ? "Google rejected the key. Is the Web Risk API enabled, with billing on?" : null,
  });

  heading("2 of 4: WhatsApp (from your Meta app, README step 2)");
  await ask({ key: "META_APP_ID", label: "App ID", help: "App settings > Basic.", check: async (v) => (/^\d+$/.test(v) ? null : "It is a number.") });
  await ask({
    key: "WHATSAPP_APP_SECRET", label: "App secret", secret: true, help: "App settings > Basic > App secret > Show.",
    check: async (secret) => { await graph(env.META_APP_ID!, `${env.META_APP_ID}|${secret}`); return null; },
  });
  await ask({ key: "WHATSAPP_TOKEN", label: "Access token", secret: true, help: "A permanent system user token (README step 2)." });
  await ask({
    key: "WHATSAPP_PHONE_NUMBER_ID", label: "Phone number ID", help: "WhatsApp > API Setup.",
    check: async (id) => {
      const info = await graph(`${id}?fields=display_phone_number`, env.WHATSAPP_TOKEN!);
      console.log(`  Bot number: ${info.display_phone_number}`);
      return null;
    },
  });
  await ask({ key: "WHATSAPP_BUSINESS_ACCOUNT_ID", label: "WhatsApp Business Account ID", help: "Also on WhatsApp > API Setup." });
  try {
    const { data } = await graph(`debug_token?input_token=${encodeURIComponent(env.WHATSAPP_TOKEN!)}`, `${env.META_APP_ID}|${env.WHATSAPP_APP_SECRET}`);
    if (data?.expires_at) console.log("  ! This token expires (the temporary one lasts 24 hours). The bot will stop then. Make a permanent one and run setup again.");
  } catch {
    console.log("  ! Couldn't check when the token expires.");
  }

  heading("3 of 4: Who can use it");
  console.log("\nThe bot answers only these numbers. Add the country code, e.g. +91 ...; separate with commas.");
  for (;;) {
    const answer = (await prompt(`Phone numbers${env.ALLOWED_NUMBERS ? " (Enter keeps the saved ones)" : ""}: `)) || env.ALLOWED_NUMBERS || "";
    const numbers = answer.split(",").filter((n) => n.trim()).map((n) => normalisePhone(n));
    if (numbers.length && numbers.every(Boolean)) {
      env.ALLOWED_NUMBERS = numbers.join(",");
      console.log(`  ✓ ${numbers.map((n) => `+${n}`).join(", ")}`);
      break;
    }
    console.log("  ✗ One of those isn't a full phone number.");
  }
  const hindi = /^h/i.test(await prompt(`Reply in English or Hindi by default? [e/h] (now ${env.DEFAULT_LANGUAGE === "hi" ? "Hindi" : "English"}): `) || env.DEFAULT_LANGUAGE || "");
  env.DEFAULT_LANGUAGE = hindi ? "hi" : "en";
  save();

  heading("4 of 4: Put it online (Vercel, free plan)");
  if (!(await yes("Deploy now?"))) return console.log('Saved. Run "npm run setup" again when ready.');
  if (!(await vercel(["whoami"])).ok) await must(vercel(["login"]), "Vercel sign-in");
  await must(vercel(["link", "--yes", "--project", env.VERCEL_PROJECT!]), "Creating the Vercel project");
  if (!env.DATABASE_ADDED) {
    console.log("\nAdding the free settings database. Accept the terms and choose the free plan if asked.");
    await must(vercel(["integration", "add", "upstash/upstash-kv", "--environment", "production", "--no-env-pull"]), "Adding the database");
    env.DATABASE_ADDED = "yes";
    save();
  }
  const settings = [
    "GROQ_API_KEY", "WEB_RISK_API_KEY", "WHATSAPP_TOKEN", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN",
    "ALLOWED_NUMBERS", "PHONE_HASH_SALT", "DEFAULT_LANGUAGE", "GRAPH_API_VERSION",
    "READ_MODEL", "SEE_MODEL", "JUDGE_MODEL",
  ];
  for (const name of settings) {
    if (env[name]) await must(vercel(["env", "add", name, "production", "--force"], env[name]), `Saving ${name}`);
  }
  await must(vercel(["deploy", "--prod", "--yes"]), "Deploying");

  let url = env.PUBLIC_URL || `https://${env.VERCEL_PROJECT}.vercel.app`;
  while (!(await isOurs(url))) {
    console.log(`\nI couldn't reach your bot at ${url}.`);
    const typed = await prompt("Paste the Production domain from your Vercel dashboard (Enter to retry): ");
    if (typed) url = `https://${typed.replace(/^https?:\/\//, "").replace(/\/.*$/, "")}`;
  }
  env.PUBLIC_URL = url;
  save();
  console.log(`✓ Online at ${url}`);

  heading("Connecting WhatsApp");
  const callback = `${url}/webhook`;
  try {
    await graph(`${env.META_APP_ID}/subscriptions`, `${env.META_APP_ID}|${env.WHATSAPP_APP_SECRET}`, {
      object: "whatsapp_business_account", callback_url: callback, verify_token: env.WHATSAPP_VERIFY_TOKEN!, fields: "messages",
    });
    console.log("✓ Webhook registered");
  } catch (error) {
    console.log(`Meta didn't let me register the webhook (${(error as Error).message}). Do it by hand, it takes a minute:`);
    console.log(`  Meta app > WhatsApp > Configuration > Edit\n  Callback URL: ${callback}\n  Verify token: ${env.WHATSAPP_VERIFY_TOKEN}\n  Then turn on the "messages" field.`);
    await prompt("Press Enter when done. ");
  }
  try {
    await graph(`${env.WHATSAPP_BUSINESS_ACCOUNT_ID}/subscribed_apps`, env.WHATSAPP_TOKEN!, {});
    console.log("✓ App linked to your WhatsApp account");
  } catch (error) {
    console.log(`! Couldn't link the app to the WhatsApp account: ${(error as Error).message}`);
  }

  console.log(`\nLast steps:
  1. Test number only: add each family member under WhatsApp > API Setup > "To" and enter the code WhatsApp sends them.
  2. From one of those phones, send "hi" to the bot number.`);
}

await main();
