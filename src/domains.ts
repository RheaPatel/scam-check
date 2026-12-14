import { isIP } from "node:net";
import { domainToUnicode } from "node:url";
import { parse } from "tldts";
import { brandOwning, brands, type Brand } from "./brands.js";
import type { FlagCode } from "./types.js";

// Registries that only admit verified banks or government bodies.
const RESTRICTED = /(^|\.)(bank\.in|gov\.in|nic\.in)$/;
const FREE_MAIL = new Set(["gmail.com", "yahoo.com", "yahoo.co.in", "outlook.com", "hotmail.com", "rediffmail.com", "proton.me", "protonmail.com"]);

export interface DomainFinding {
  host: string;
  /** Registrable domain, e.g. "hdfc-kyc.co.in". */
  domain: string;
  official: boolean;
  imitates?: string;
  flags: FlagCode[];
}

const CONFUSABLES: Record<string, string> = {
  "0": "o", "1": "l", "i": "l", "3": "e", "5": "s",
  "а": "a", "е": "e", "о": "o", "р": "p", "с": "c", "у": "y", "х": "x", "і": "l", "ѕ": "s", "ԁ": "d", "ο": "o", "α": "a", "ı": "l",
};

function skeleton(label: string): string {
  const plain = label.normalize("NFKD").replace(/\p{M}/gu, "");
  return [...plain].map((c) => CONFUSABLES[c] ?? c).join("").replace(/rn/g, "m").replace(/vv/g, "w");
}

/** Damerau-Levenshtein (adjacent swaps count as one edit). */
export function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
      }
    }
  }
  return d[a.length]![b.length]!;
}

// Brand words to look for: the main label of each domain, e.g. "hdfcbank", plus one-word names.
const keywords: { word: string; brand: Brand }[] = brands.flatMap((brand) => {
  const words = new Set(
    [...brand.domains.map((d) => parse(d).domainWithoutSuffix ?? ""), brand.name, ...(brand.aliases ?? [])]
      .map((w) => w.toLowerCase())
      .filter((w) => /^[a-z0-9]{3,}$/.test(w)),
  );
  // Too generic to mean a brand when seen inside another domain.
  for (const generic of ["pay", "live", "office", "yes", "mail", "post", "idea", "kite", "cred", "bank"]) words.delete(generic);
  return [...words].map((word) => ({ word, brand }));
});

function imitated(label: string, subdomain: string): Brand | undefined {
  const tokens = [...label.split("-"), ...subdomain.split(/[.-]/)].filter(Boolean);
  const bare = skeleton(label.replace(/-/g, ""));
  for (const { word, brand } of keywords) {
    const target = skeleton(word);
    if (bare === target) return brand; // paypa1, hd-fc, wrong suffix (paytm.xyz)
    const allowed = word.length >= 9 ? 2 : word.length >= 5 ? 1 : 0;
    if (allowed && editDistance(bare, target) <= allowed) return brand; // ffacebook
    if (tokens.some((t) => skeleton(t) === target)) return brand; // hdfc-bank-kyc
    if (word.length >= 6 && bare.includes(target)) return brand; // secureicicibanklogin
  }
  return undefined;
}

export function inspectHost(rawHost: string): DomainFinding {
  const host = rawHost.toLowerCase().replace(/\.$/, "").replace(/^\[|\]$/g, "");
  if (isIP(host)) return { host, domain: host, official: false, flags: ["ip_link"] };

  const unicode = domainToUnicode(host) || host;
  const parsed = parse(host, { allowPrivateDomains: true });
  const domain = parsed.domain ?? host;

  if (RESTRICTED.test(host) || brandOwning(host) || brandOwning(domain)) {
    return { host, domain, official: true, flags: [] };
  }

  const flags: FlagCode[] = [];
  if (host.split(".").some((l) => l.startsWith("xn--"))) flags.push("punycode");

  const view = parse(unicode, { allowPrivateDomains: true, validateHostname: false });
  const brand = imitated(view.domainWithoutSuffix ?? unicode, view.subdomain ?? "");
  if (brand) flags.push("lookalike_domain");

  return { host, domain, official: false, imitates: brand?.name, flags };
}

export function isFreeMail(domain: string): boolean {
  return FREE_MAIL.has(domain);
}

/** True when a known brand is claimed but this domain isn't one of theirs. */
export function mismatchesBrand(finding: DomainFinding, brand: Brand): boolean {
  if (brand.domains.includes(finding.host) || brand.domains.includes(finding.domain)) return false;
  return !RESTRICTED.test(finding.host);
}
