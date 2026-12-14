import type { CheckReport } from "./checks.js";
import type { FlagCode, Verdict } from "./types.js";

// The model writes the explanation; code has the final say on the hard facts.
export function decide(model: Verdict, report: CheckReport, unreadable: boolean): Verdict {
  const has = (f: FlagCode) => report.flags.includes(f);
  if (has("known_bad_link")) return "likely_scam";
  if (unreadable) return "not_sure";
  if (model !== "looks_fine") return model;
  const contradicts: FlagCode[] = [
    "lookalike_domain", "brand_mismatch", "new_domain", "punycode", "ip_link", "free_email_sender", "link_unchecked",
  ];
  return contradicts.some(has) ? "not_sure" : "looks_fine";
}
