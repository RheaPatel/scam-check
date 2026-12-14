import { createHmac, timingSafeEqual } from "node:crypto";
import type { Image } from "./types.js";

const MAX_IMAGE_BYTES = 3 * 1024 * 1024; // stays within the AI service's upload limit
const graph = () => `https://graph.facebook.com/${process.env.GRAPH_API_VERSION || "v27.0"}`;
const auth = () => ({ authorization: `Bearer ${process.env.WHATSAPP_TOKEN}` });

export function validSignature(rawBody: string, header: string | undefined, appSecret: string): boolean {
  const expected = Buffer.from(`sha256=${createHmac("sha256", appSecret).update(rawBody).digest("hex")}`);
  const given = Buffer.from(header ?? "");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export interface Incoming {
  id: string;
  from: string;
  phoneNumberId: string;
  type: string;
  text: string;
  mediaId?: string;
}

export function parseIncoming(body: any): Incoming[] {
  const out: Incoming[] = [];
  for (const entry of body?.entry ?? []) {
    for (const change of entry?.changes ?? []) {
      const phoneNumberId = change?.value?.metadata?.phone_number_id;
      for (const m of change?.value?.messages ?? []) {
        if (!m?.id || !m?.from || !phoneNumberId) continue;
        out.push({
          id: m.id,
          from: m.from,
          phoneNumberId,
          type: m.type,
          text: m.text?.body ?? m.image?.caption ?? "",
          mediaId: m.image?.id,
        });
      }
    }
  }
  return out;
}

export async function sendText(phoneNumberId: string, to: string, body: string): Promise<void> {
  const res = await fetch(`${graph()}/${phoneNumberId}/messages`, {
    method: "POST",
    headers: { ...auth(), "content-type": "application/json" },
    body: JSON.stringify({ messaging_product: "whatsapp", to, type: "text", text: { body, preview_url: false } }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`WhatsApp send failed: HTTP ${res.status}`);
}

/** Downloads into memory only. */
export async function downloadImage(mediaId: string): Promise<Image> {
  const signal = AbortSignal.timeout(15_000);
  const meta = await fetch(`${graph()}/${encodeURIComponent(mediaId)}`, { headers: auth(), signal });
  if (!meta.ok) throw new Error(`media lookup failed: HTTP ${meta.status}`);
  const { url, mime_type, file_size } = (await meta.json()) as { url: string; mime_type: string; file_size?: number };
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(mime_type)) throw new Error("unsupported image type");
  if ((file_size ?? 0) > MAX_IMAGE_BYTES) throw new Error("image too large");
  const res = await fetch(url, { headers: auth(), signal });
  if (!res.ok) throw new Error(`media download failed: HTTP ${res.status}`);
  const data = Buffer.from(await res.arrayBuffer());
  if (data.length > MAX_IMAGE_BYTES) throw new Error("image too large");
  return { data, mediaType: mime_type as Image["mediaType"] };
}
