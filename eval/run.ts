// Scores the 30 scams and 30 real messages with your Groq key. Free, but the per-minute
// limit makes it take 15 minutes or so, and it uses a good part of the day's allowance.
// Run after every prompt change:  npm run eval
import { check, liveDeps } from "../src/check.js";
import cases from "./cases.json" with { type: "json" };

// The test domains are invented, so skip network lookups and score the reading and code rules.
const deps = {
  ...liveDeps,
  services: {
    expand: async (u: URL) => u,
    reputation: async () => "not_listed" as const,
    ageDays: async () => null,
  },
};

process.env.AI_MAX_WAIT_SECONDS ||= "90";

const tally: Record<string, number> = {};
const misses: string[] = [];
for (const { label, text } of cases) {
  try {
    const result = await check(text, undefined, "en", deps);
    const verdict = result.kind === "verdict" ? result.verdict : "not_a_check";
    tally[`${label}:${verdict}`] = (tally[`${label}:${verdict}`] ?? 0) + 1;
    const wrong = label === "scam" ? verdict !== "likely_scam" : verdict === "likely_scam" || verdict === "not_sure";
    if (wrong) misses.push(`${label} -> ${verdict}: ${text.slice(0, 80)}`);
    process.stdout.write(wrong ? "x" : ".");
  } catch (error) {
    tally[`${label}:error`] = (tally[`${label}:error`] ?? 0) + 1;
    process.stdout.write("E");
  }
}
console.table(tally);
console.log(misses.join("\n") || "No misses.");
// The dangerous mistake: telling a parent a scam looks fine.
process.exitCode = tally["scam:looks_fine"] ? 1 : 0;
