import data from "./brands.json" with { type: "json" };

export interface Brand {
  name: string;
  domains: string[];
  aliases?: string[];
}

export const brands: Brand[] = data;

const normalise = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

export function findBrand(claimed: string): Brand | undefined {
  const wanted = normalise(claimed);
  if (!wanted) return undefined;
  return brands.find((b) => [b.name, ...(b.aliases ?? [])].some((n) => normalise(n) === wanted));
}

export function brandOwning(domain: string): Brand | undefined {
  return brands.find((b) => b.domains.includes(domain));
}
