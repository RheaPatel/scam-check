// Public pages: what the bot is, and its privacy policy (Meta requires one).
const page = (title: string, body: string) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{font:17px/1.6 system-ui,sans-serif;max-width:640px;margin:48px auto;padding:0 20px;color:#1d1d1f}h1{font-size:28px}a{color:#0a66c2}footer{margin-top:48px;font-size:14px;color:#666}</style></head>
<body>${body}<footer><a href="/">Scam Check</a> · <a href="/privacy">Privacy</a></footer></body></html>`;

export const home = page("Scam Check", `<h1>Scam Check</h1>
<p>Check a suspicious message, link or screenshot. It replies <b>likely scam</b>, <b>looks fine</b> or <b>not sure</b>, with a short reason, in English or Hindi.</p>
<p><a href="/try">Check a message in your browser</a>. On WhatsApp it only answers phone numbers the owner has added. It never says a message is definitely safe.</p>
<p>The code is open source: <a href="https://github.com/RheaPatel/scam-check">github.com/RheaPatel/scam-check</a>.</p>`);

export const privacy = page("Scam Check privacy policy", `<h1>Privacy policy</h1>
<p>Scam Check is a personal, non-commercial helper that checks messages for scams, on WhatsApp and on the web.</p>
<h2>What it keeps</h2>
<ul><li>No message text, links or images are stored. They are checked in memory and discarded.</li>
<li>A one-way hash of the sender's phone number, their language choice, whether they have been welcomed, and a daily usage count.</li>
<li>For one hour, short codes naming why a message was flagged, so "why" can be answered.</li>
<li>Logs contain counts and verdicts only, never message content.</li></ul>
<h2>The browser extension</h2>
<ul><li>It only acts when you click its button or choose "Check with Scam Check" from the right-click menu. It does not read your pages or browsing in the background.</li>
<li>When you click "Check this page" it takes one screenshot of the visible tab. You can crop it first; only the part you choose is sent to check. Right-click checks send only the link or text you picked.</li>
<li>It stores only your settings (reply language and, if you change it, the server address) in Chrome's sync storage.</li></ul>
<h2>Who it is shared with</h2>
<p>To answer, a message is sent to Groq (the AI model, with digits such as OTPs, card and account numbers masked first) and links may be checked with Google Web Risk and domain registration records. Messages travel through Meta's WhatsApp Business Platform. Nothing is sold or used for advertising.</p>
<h2>Deleting your data</h2>
<p>Send <b>STOP</b> to the bot to delete everything it keeps about your number.</p>
<h2>Contact</h2>
<p>Questions: open an issue at <a href="https://github.com/RheaPatel/scam-check">github.com/RheaPatel/scam-check</a>.</p>`);
