export type Reputation = "bad" | "not_listed" | "unavailable";

export async function webRisk(url: string, key = process.env.WEB_RISK_API_KEY): Promise<Reputation> {
  if (!key) return "unavailable";
  const query = new URLSearchParams({ uri: url });
  for (const t of ["MALWARE", "SOCIAL_ENGINEERING", "UNWANTED_SOFTWARE"]) query.append("threatTypes", t);
  try {
    const res = await fetch(`https://webrisk.googleapis.com/v1/uris:search?${query}`, {
      headers: { "x-goog-api-key": key },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return "unavailable";
    const body = (await res.json()) as { threat?: unknown };
    return body.threat ? "bad" : "not_listed";
  } catch {
    return "unavailable";
  }
}
