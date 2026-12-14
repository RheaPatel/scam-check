import { findBrand } from "./brands.js";
import { inspectHost, isFreeMail, mismatchesBrand, type DomainFinding } from "./domains.js";
import { expand, findEmailDomains, findUrls, isShortener, toUrl } from "./links.js";
import { domainAgeDays } from "./rdap.js";
import { webRisk, type Reputation } from "./reputation.js";
import type { FlagCode } from "./types.js";

const MAX_LINKS = 5;
const NEW_DOMAIN_DAYS = 30;

export interface LinkReport extends DomainFinding {
  url: string;
  source: "link" | "email_sender";
  expandedFrom?: string;
  reputation?: Reputation;
  ageDays?: number | null;
}

export interface CheckReport {
  links: LinkReport[];
  flags: FlagCode[];
}

export interface Services {
  expand: typeof expand;
  reputation: (url: string) => Promise<Reputation>;
  ageDays: (domain: string) => Promise<number | null>;
}

export const liveServices: Services = { expand, reputation: (u) => webRisk(u), ageDays: (d) => domainAgeDays(d) };

export interface CheckInput {
  text: string;
  links?: string[];
  senderEmails?: string[];
  claimedBrand?: string;
}

export async function runChecks(input: CheckInput, services = liveServices): Promise<CheckReport> {
  const brand = input.claimedBrand ? findBrand(input.claimedBrand) : undefined;

  const unique = new Map<string, URL>();
  for (const raw of [...findUrls(input.text), ...(input.links ?? [])]) {
    const url = toUrl(raw);
    if (url) unique.set(url.href, url);
  }
  const senders = new Set([
    ...findEmailDomains(input.text),
    ...findEmailDomains((input.senderEmails ?? []).join(" ")),
  ]);

  const links = await Promise.all(
    [...unique.values()].slice(0, MAX_LINKS).map(async (original): Promise<LinkReport> => {
      const url = await services.expand(original);
      const finding = inspectHost(url.hostname);
      const [reputation, ageDays] = await Promise.all([
        services.reputation(url.href),
        finding.official || finding.flags.includes("ip_link") ? Promise.resolve(null) : services.ageDays(finding.domain),
      ]);
      const report: LinkReport = { ...finding, flags: [...finding.flags], url: url.href, source: "link", reputation, ageDays };
      if (url.href !== original.href) report.expandedFrom = original.href;
      if (reputation === "bad") report.flags.push("known_bad_link");
      if (ageDays !== null && ageDays < NEW_DOMAIN_DAYS) report.flags.push("new_domain");
      // An unexpanded short link hides its destination; an unlisted result means little without Web Risk.
      if (isShortener(url) || (!finding.official && reputation === "unavailable")) report.flags.push("link_unchecked");
      if (brand && !isShortener(url) && mismatchesBrand(finding, brand)) report.flags.push("brand_mismatch");
      return report;
    }),
  );

  const emails = await Promise.all(
    [...senders].slice(0, 3).map(async (host): Promise<LinkReport> => {
      const finding = inspectHost(host);
      const free = isFreeMail(finding.domain);
      const ageDays = finding.official || free ? null : await services.ageDays(finding.domain);
      const report: LinkReport = { ...finding, flags: [...finding.flags], url: host, source: "email_sender", ageDays };
      if (ageDays !== null && ageDays < NEW_DOMAIN_DAYS) report.flags.push("new_domain");
      if (brand && free) report.flags.push("free_email_sender");
      else if (brand && mismatchesBrand(finding, brand)) report.flags.push("brand_mismatch");
      return report;
    }),
  );

  const all = [...links, ...emails];
  return { links: all, flags: [...new Set(all.flatMap((l) => l.flags))] };
}
