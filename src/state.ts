import { createHmac } from "node:crypto";
import { Redis } from "@upstash/redis";

// Holds settings and counters only. Never message content.
export interface Store {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  /** Sets only if absent; true when this call created the key. */
  claim(key: string, ttlSeconds: number): Promise<boolean>;
  incr(key: string, ttlSeconds: number): Promise<number>;
  del(...keys: string[]): Promise<void>;
}

export function memoryStore(): Store {
  const data = new Map<string, { value: string; expires: number }>();
  const read = (k: string) => {
    const hit = data.get(k);
    return hit && hit.expires > Date.now() ? hit.value : null;
  };
  const write = (k: string, value: string, ttl: number) => void data.set(k, { value, expires: Date.now() + ttl * 1000 });
  return {
    async get(k) { return read(k); },
    async set(k, v, ttl) { write(k, v, ttl); },
    async claim(k, ttl) {
      if (read(k) !== null) return false;
      write(k, "1", ttl);
      return true;
    },
    async incr(k, ttl) {
      const next = Number(read(k) ?? 0) + 1;
      write(k, String(next), ttl);
      return next;
    },
    async del(...keys) { keys.forEach((k) => data.delete(k)); },
  };
}

export function redisStore(url: string, token: string): Store {
  const redis = new Redis({ url, token, automaticDeserialization: false });
  return {
    get: (k) => redis.get<string>(k),
    async set(k, v, ttl) { await redis.set(k, v, { ex: ttl }); },
    async claim(k, ttl) { return (await redis.set(k, "1", { ex: ttl, nx: true })) === "OK"; },
    async incr(k, ttl) {
      const n = await redis.incr(k);
      if (n === 1) await redis.expire(k, ttl);
      return n;
    },
    async del(...keys) { await redis.del(...keys); },
  };
}

export function defaultStore(): Store {
  const url = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
  if (url && token) return redisStore(url, token);
  if (process.env.VERCEL) throw new Error("Redis is required on Vercel");
  return memoryStore();
}

export function hashPhone(phone: string, salt: string): string {
  return createHmac("sha256", salt).update(phone).digest("hex").slice(0, 32);
}
