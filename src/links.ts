import { lookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";

const SHORTENERS = new Set([
  "bit.ly", "tinyurl.com", "t.co", "goo.gl", "is.gd", "cutt.ly", "rb.gy", "ow.ly", "buff.ly",
  "rebrand.ly", "shorturl.at", "tiny.cc", "lnkd.in", "s.id", "t.ly", "v.gd", "shorturl.asia",
]);

const URL_RE = /\bhttps?:\/\/[^\s<>"'`]+|(?<![@\w.-])(?:[\p{L}\p{N}-]+\.)+(?:\p{L}{2,}|xn--[a-z0-9-]+)(?![@\w-])(?:\/[^\s<>"'`]*)?/giu;
const EMAIL_RE = /[\w.+-]+@([\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+)/gu;

export function toUrl(raw: string): URL | null {
  const trimmed = raw.trim().replace(/[.,;:!?)\]}>'"।]+$/u, "");
  try {
    const url = new URL(/^https?:\/\//i.test(trimmed) ? trimmed : `http://${trimmed}`);
    return url.hostname.includes(".") ? url : null;
  } catch {
    return null;
  }
}

export function findUrls(text: string): string[] {
  return [...text.matchAll(URL_RE)].map((m) => m[0]);
}

export function findEmailDomains(text: string): string[] {
  return [...text.matchAll(EMAIL_RE)].map((m) => m[1]!.toLowerCase());
}

// --- Short link expansion, guarded against reaching private addresses ---

const blocked = new BlockList();
for (const [net, bits] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["224.0.0.0", 3],
] as const) blocked.addSubnet(net, bits, "ipv4");

const publicV6 = new BlockList();
publicV6.addSubnet("2000::", 3, "ipv6");

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, "ipv4");
  if (family === 6) return publicV6.check(address, "ipv6");
  return false;
}

// Validates the very address the socket will connect to (no DNS rebinding gap).
const safeLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, "", 4);
    if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address))) {
      return callback(new Error("blocked address"), "", 4);
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0]!.address, addresses[0]!.family);
  });
};

function redirectTarget(url: URL): Promise<string | null> {
  return new Promise((resolve) => {
    const client = url.protocol === "https:" ? https : http;
    const req = client.request(
      url,
      { method: "HEAD", lookup: safeLookup, signal: AbortSignal.timeout(3000) },
      (res) => {
        res.resume();
        const status = res.statusCode ?? 0;
        resolve(status >= 300 && status < 400 ? (res.headers.location ?? null) : null);
      },
    );
    req.on("error", () => resolve(null));
    req.end();
  });
}

export function isShortener(url: URL): boolean {
  return SHORTENERS.has(url.hostname.replace(/^www\./, ""));
}

/** Follows redirects only while the host is a known shortener, so we never visit the destination. */
export async function expand(url: URL): Promise<URL> {
  let current = url;
  for (let hop = 0; hop < 4 && isShortener(current); hop++) {
    if (isIP(current.hostname) || current.port || current.username) break;
    const location = await redirectTarget(current);
    if (!location) break;
    const next = URL.parse(location, current);
    if (!next || !/^https?:$/.test(next.protocol)) break;
    current = next;
  }
  return current;
}
