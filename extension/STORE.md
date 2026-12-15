# Chrome Web Store listing

**Name:** Scam Check

**Summary (132 chars max):**
Check a suspicious page, link or text for scams. Get likely scam, looks fine or not sure, with the reason and what to do.

**Category:** Tools (or Privacy & Security). **Language:** English.

**Description:**
Not sure if an email, text or website is a scam? Click Scam Check.

• Check this page: takes one screenshot of the tab you're on. Crop it to just the message, then check.
• Right-click any link or selected text and choose "Check with Scam Check".
• You get a plain answer — likely scam, looks fine, or not sure — with the reason, what to do, and exactly what was checked, each linked to a public source (ICANN domain records, Google Safe Browsing, the real company's website).
• English and Hindi.

What it checks: lookalike web addresses (paypa1.com, hdfc-bank-kyc.in), links that don't belong to the company the message claims to be from, brand-new websites, short links (it follows them to see where they really go), and classic scam tricks like urgency, threats, prizes, and requests for money, OTPs or passwords.

Private by design: it only acts when you click. Nothing you check is stored. Numbers like OTPs and card numbers in text are hidden before checking. Open source: github.com/RheaPatel/scam-check

It can be wrong, and it never says a message is definitely safe.

**Single purpose:** Check content the user chooses (a screenshot of the current tab, a link, or selected text) for signs of a scam and show the result.

**Permission justifications:**
- activeTab: to take a screenshot of the current tab only when the user clicks "Check this page".
- contextMenus: to add "Check this link / text with Scam Check" to the right-click menu.
- storage: to remember the reply language and, optionally, a custom server address.
- Host permission (scam-check-5dce31.vercel.app): the Scam Check server that analyzes what the user chose to check.
- Optional host permission (https://*/*): only requested if the user enters their own Scam Check server in Settings, and only for that one address.

**Remote code:** No. All code is in the package.

**Data usage (Privacy practices tab):**
- Collects "Website content" (the screenshot, link or text the user chooses to check). Sent to the Scam Check server to analyze, then discarded; not stored, not sold, not used for anything else.
- Not used or transferred for purposes unrelated to the single purpose; not used for creditworthiness or lending; not sold to third parties.
- Privacy policy: https://scam-check-5dce31.vercel.app/privacy
