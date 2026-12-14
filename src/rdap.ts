const BOOTSTRAP = "https://data.iana.org/rdap/dns.json";
let services: Promise<[string[], string[]][]> | undefined;

async function getJson(url: string): Promise<any> {
  const res = await fetch(url, { headers: { accept: "application/rdap+json" }, signal: AbortSignal.timeout(4000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Age in days from the registry, or null when the registry has no answer (common for some country domains). */
export async function domainAgeDays(domain: string, now = Date.now()): Promise<number | null> {
  try {
    services ??= getJson(BOOTSTRAP).then((b) => b.services);
    const tld = domain.slice(domain.lastIndexOf(".") + 1);
    const base = (await services).find(([tlds]) => tlds.includes(tld))?.[1]?.[0];
    if (!base) return null;
    const record = await getJson(`${base.replace(/\/?$/, "/")}domain/${encodeURIComponent(domain)}`);
    const date = record.events?.find((e: any) => e.eventAction === "registration")?.eventDate;
    const registered = Date.parse(date);
    return Number.isNaN(registered) ? null : Math.floor((now - registered) / 86_400_000);
  } catch {
    services = undefined;
    return null;
  }
}
