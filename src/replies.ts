import type { FlagCode, Lang, Verdict } from "./types.js";

const flagText: Record<FlagCode, Record<Lang, string>> = {
  known_bad_link: { en: "The link is on Google's list of dangerous sites.", hi: "यह लिंक Google की खतरनाक साइटों की सूची में है।" },
  lookalike_domain: { en: "The web address imitates a real company's address.", hi: "वेब पता किसी असली कंपनी के पते की नकल करता है।" },
  brand_mismatch: { en: "The address doesn't belong to the company the message claims to be from.", hi: "यह पता उस कंपनी का नहीं है जिसका नाम संदेश में लिया गया है।" },
  new_domain: { en: "The website was created only days or weeks ago.", hi: "यह वेबसाइट कुछ ही दिन या हफ़्ते पहले बनी है।" },
  punycode: { en: "The web address uses look-alike foreign letters.", hi: "वेब पते में मिलते-जुलते विदेशी अक्षर हैं।" },
  ip_link: { en: "The link is a bare number address, not a company website.", hi: "लिंक में कंपनी की वेबसाइट की जगह सिर्फ़ नंबर वाला पता है।" },
  free_email_sender: { en: "A company is writing from a free personal email address.", hi: "कंपनी के नाम पर एक मुफ़्त निजी ईमेल से लिखा गया है।" },
  asks_secret: { en: "It asks for an OTP, PIN, password or card details.", hi: "इसमें OTP, PIN, पासवर्ड या कार्ड की जानकारी माँगी गई है।" },
  asks_payment: { en: "It asks you to send or approve money.", hi: "इसमें पैसे भेजने या मंज़ूर करने को कहा गया है।" },
  urgency_threat: { en: "It rushes or threatens you.", hi: "इसमें जल्दबाज़ी या धमकी दी गई है।" },
  prize_offer: { en: "It promises a prize, job or money that's too good.", hi: "इसमें इनाम, नौकरी या पैसे का लुभावना वादा है।" },
  remote_app: { en: "It asks you to install an app or share your screen.", hi: "इसमें ऐप डालने या स्क्रीन दिखाने को कहा गया है।" },
  unknown_contact: { en: "It comes from an unknown number posing as someone you trust.", hi: "अनजान नंबर किसी भरोसेमंद व्यक्ति या संस्था बनकर संपर्क कर रहा है।" },
  link_unchecked: { en: "I couldn't fully check the link.", hi: "मैं लिंक की पूरी जाँच नहीं कर पाया।" },
};

const header: Record<Verdict, Record<Lang, string>> = {
  likely_scam: { en: "🔴 *Likely scam.*", hi: "🔴 *शायद धोखा है।*" },
  looks_fine: { en: "🟢 *Looks fine.*", hi: "🟢 *ठीक लगता है।*" },
  not_sure: { en: "🟡 *Not sure, don't act yet.*", hi: "🟡 *पक्का नहीं, अभी कुछ न करें।*" },
};

export const advice: Record<Verdict, Record<Lang, string>> = {
  likely_scam: { en: "Don't click, reply or pay. Delete it.", hi: "क्लिक न करें, जवाब न दें, पैसे न भेजें। इसे मिटा दें।" },
  looks_fine: { en: "I can be wrong. Never share OTPs or PINs with anyone.", hi: "मुझसे गलती हो सकती है। OTP या PIN किसी को न बताएँ।" },
  not_sure: { en: "Don't click or pay. Call the company or person on a number you already trust.", hi: "क्लिक या भुगतान न करें। कंपनी या व्यक्ति को पहले से पता भरोसेमंद नंबर पर फ़ोन करें।" },
};

const whyHint: Record<Lang, string> = { en: "Reply *why* for the warning signs.", hi: "चेतावनी के संकेत जानने के लिए *क्यों* लिखें।" };

export function verdictReply(lang: Lang, verdict: Verdict, reason: string, flags: FlagCode[]): string {
  const parts = [`${header[verdict][lang]} ${reason}`.trim(), advice[verdict][lang]];
  if (flags.length) parts.push(whyHint[lang]);
  return parts.join("\n\n");
}

export function reasonFromFlags(lang: Lang, flags: FlagCode[]): string {
  return flags.slice(0, 2).map((f) => flagText[f][lang]).join(" ");
}

export function flagLines(lang: Lang, flags: FlagCode[]): string[] {
  return flags.map((f) => flagText[f][lang]);
}

export function whyReply(lang: Lang, flags: FlagCode[]): string {
  if (!flags.length) return t.nothingToExplain[lang];
  return flags.map((f) => `• ${flagText[f][lang]}`).join("\n");
}

export const t = {
  welcome: {
    en: "Hello! I'm Scam Check. Forward me a suspicious message, link or screenshot and I'll tell you if it looks like a scam. I check it and then delete it; I don't store it (the AI service I use may keep a copy for a short time). Send *Hindi* for Hindi, *STOP* to be forgotten.\n\nनमस्ते! हिंदी में जवाब के लिए *हिंदी* लिखें।",
    hi: "नमस्ते! मैं Scam Check हूँ। कोई भी संदिग्ध संदेश, लिंक या स्क्रीनशॉट मुझे भेजें। मैं जाँच कर उसे मिटा देता हूँ, सहेजता नहीं (जिस AI सेवा का मैं उपयोग करता हूँ वह थोड़े समय तक प्रति रख सकती है)। अंग्रेज़ी के लिए *English*, मुझसे हटने के लिए *STOP* लिखें।",
  },
  languageSet: { en: "OK, I'll reply in English.", hi: "ठीक है, अब मैं हिंदी में जवाब दूँगा।" },
  stopped: { en: "Done. I've removed your number's settings.", hi: "हो गया। आपके नंबर की सेटिंग हटा दी गई है।" },
  onlyChecks: { en: "I only check messages for scams. Forward me the message, link or a screenshot.", hi: "मैं सिर्फ़ संदेशों में धोखे की जाँच करता हूँ। संदेश, लिंक या स्क्रीनशॉट भेजें।" },
  unsupported: { en: "I can't read that yet. Please send a screenshot or the text.", hi: "मैं इसे अभी नहीं पढ़ सकता। कृपया स्क्रीनशॉट या टेक्स्ट भेजें।" },
  limit: { en: "You've reached today's limit. Don't act on anything you're unsure of; ask family.", hi: "आज की सीमा पूरी हो गई। शक हो तो कुछ न करें; परिवार से पूछें।" },
  failed: { en: "🟡 I couldn't check that just now. Don't act on it yet; try again in a few minutes.", hi: "🟡 अभी जाँच नहीं हो पाई। कुछ न करें; थोड़ी देर बाद फिर भेजें।" },
  nothingToExplain: { en: "I have no warning signs saved. Forward the message again.", hi: "कोई संकेत सहेजा नहीं है। संदेश फिर से भेजें।" },
  neverShare: { en: "Never share OTPs, PINs or card numbers with anyone, including me.", hi: "OTP, PIN या कार्ड नंबर किसी को न भेजें, मुझे भी नहीं।" },
} satisfies Record<string, Record<Lang, string>>;
