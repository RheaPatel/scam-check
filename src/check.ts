import { runChecks, liveServices, type LinkReport, type Services } from "./checks.js";
import * as reader from "./reader.js";
import { redact } from "./redact.js";
import { reasonFromFlags, t, verdictReply } from "./replies.js";
import type { FlagCode, Image, Lang, Verdict } from "./types.js";
import { decide } from "./verdict.js";

export type CheckResult =
  | { kind: "not_a_check" }
  | { kind: "verdict"; verdict: Verdict; flags: FlagCode[]; reply: string; reason: string; unreadable: boolean; links: LinkReport[] };

export interface Deps {
  extract: typeof reader.extract;
  judge: typeof reader.judge;
  services: Services;
}

export const liveDeps: Deps = { extract: reader.extract, judge: reader.judge, services: liveServices };

export async function check(text: string, image: Image | undefined, lang: Lang, deps = liveDeps): Promise<CheckResult> {
  // If the AI is down or rate limited, the code checks can still warn about a bad link.
  const facts = await deps.extract(text, image).catch((error: unknown) => {
    if (image) throw error;
    return null;
  });
  const content = [text, facts?.screenshot_text ?? ""].join("\n").trim();
  const report = await runChecks(
    { text: content, links: facts?.links, senderEmails: facts?.sender_emails, claimedBrand: facts?.claimed_brand },
    deps.services,
  );
  if (facts && !facts.is_check_request && !image && !report.links.length) return { kind: "not_a_check" };

  const judgement = await deps.judge(content, report, lang).catch((error: unknown) => {
    if (!report.flags.length) throw error;
    return null;
  });
  const unreadable = facts?.unreadable ?? !content;
  const verdict = decide(judgement?.verdict ?? "not_sure", report, unreadable);
  const flags = [...new Set([...report.flags, ...(judgement?.signals ?? [])])];
  // If code overrode the model, its wording would contradict the header.
  const reason = judgement && judgement.verdict === verdict ? redact(judgement.reason) : reasonFromFlags(lang, flags);
  let reply = verdictReply(lang, verdict, reason, flags);
  if (flags.includes("asks_secret")) reply += `\n\n${t.neverShare[lang]}`;
  return { kind: "verdict", verdict, flags, reply, reason, unreadable, links: report.links };
}
