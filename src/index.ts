import { waitUntil } from "@vercel/functions";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { handleMessage, liveHandlerDeps, type HandlerDeps } from "./handler.js";
import { defaultStore } from "./state.js";
import { parseIncoming, validSignature } from "./whatsapp.js";

let deps: HandlerDeps | undefined;
const app = new Hono();

// Setting names only, never values: helps someone who used one-click deploy see what's missing.
const REQUIRED = ["GROQ_API_KEY", "WHATSAPP_TOKEN", "WHATSAPP_APP_SECRET", "WHATSAPP_VERIFY_TOKEN", "ALLOWED_NUMBERS"];

app.get("/", (c) => {
  const missing = REQUIRED.filter((name) => !process.env[name]);
  if (!(process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL)) missing.push("Upstash Redis database");
  return c.text(missing.length ? `Scam Check setup is not finished. Missing: ${missing.join(", ")}` : "Scam Check is running.");
});

app.get("/webhook", (c) => {
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && c.req.query("hub.mode") === "subscribe" && c.req.query("hub.verify_token") === token) {
    return c.text(c.req.query("hub.challenge") ?? "");
  }
  return c.text("forbidden", 403);
});

app.post("/webhook", bodyLimit({ maxSize: 1024 * 1024 }), async (c) => {
  const secret = process.env.WHATSAPP_APP_SECRET;
  const raw = await c.req.text();
  if (!secret || !validSignature(raw, c.req.header("x-hub-signature-256"), secret)) return c.text("bad signature", 401);

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return c.text("bad request", 400);
  }
  deps ??= liveHandlerDeps(defaultStore());
  const d = deps;
  // Answer WhatsApp at once; do the work after the response.
  waitUntil(
    Promise.all(
      parseIncoming(body).map((m) =>
        handleMessage(m, d).catch((e: Error) => console.error(JSON.stringify({ error: e.name }))),
      ),
    ),
  );
  return c.text("ok");
});

export default app;
