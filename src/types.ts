export type Verdict = "likely_scam" | "looks_fine" | "not_sure";
export type Lang = "en" | "hi";

/** Content-free codes: safe to log and to keep briefly for the "why" reply. */
export type FlagCode =
  | "known_bad_link"
  | "lookalike_domain"
  | "brand_mismatch"
  | "new_domain"
  | "punycode"
  | "ip_link"
  | "free_email_sender"
  | "asks_secret"
  | "asks_payment"
  | "urgency_threat"
  | "prize_offer"
  | "remote_app"
  | "unknown_contact"
  | "link_unchecked";

export interface Image {
  data: Buffer;
  mediaType: "image/jpeg" | "image/png" | "image/webp" | "image/gif";
}
