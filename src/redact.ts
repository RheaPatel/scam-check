// Mask digit runs that look like OTPs, card or account numbers before text reaches the model.
// Links and email addresses are left intact so the domain checks still work.
const KEEP = /(https?:\/\/[^\s?#]+|[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s?#]*)?)/gi;
const SECRET_WORD = /(otp|one[- ]time|code|pin|password|cvv|ओटीपी|पिन|कोड)/i;
const DIGITS = /\p{Nd}(?:[ -]?\p{Nd}){2,}/gu;
const CURRENCY_BEFORE = /(₹|rs\.?|inr|\$|usd|रु\.?)\s*$/i;

function maskPlain(text: string, secretNearby: boolean): string {
  return text.replace(DIGITS, (run: string, offset: number) => {
    const count = run.replace(/[ -]/g, "").length;
    if (count >= 9) return "[number hidden]";
    if (CURRENCY_BEFORE.test(text.slice(0, offset))) return run;
    if (secretNearby) return "[code hidden]";
    if (count < 4 || /^(19|20)\d\d$/.test(run)) return run;
    return "[number hidden]";
  });
}

export function redact(text: string): string {
  const secretNearby = SECRET_WORD.test(text);
  // split() with a capture group puts the kept spans at odd indexes.
  return text
    .split(KEEP)
    .map((part, i) => (i % 2 ? part : maskPlain(part, secretNearby)))
    .join("");
}
