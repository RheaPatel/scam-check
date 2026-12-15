# Scam Check

A WhatsApp number your parents can forward a suspicious message, link or screenshot to. It replies **likely scam**, **looks fine** or **not sure**, with the reason, in English or Hindi. Each family runs its own private copy, on free plans.

It can be wrong. It never says a message is definitely safe.

## Use it now (no setup)

| | |
|---|---|
| **Web page** | [scam-check-5dce31.vercel.app/try](https://scam-check-5dce31.vercel.app/try): paste a message, link or screenshot |
| **Chrome extension** | In review on the Chrome Web Store. The link goes here when it's live. Until then: open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked** and pick the [`extension`](extension) folder. |
| **WhatsApp** | Not open to the public. Each family runs its own copy (below). |

These are run by the author: free, nothing you check is stored ([privacy](https://scam-check-5dce31.vercel.app/privacy)). Want your own copy? Read on.

There is also a **web page** at `/try` on your deployment: paste a message or a screenshot in a browser and get the same answer, with a "What I checked" list that links to public sources (ICANN, Google Safe Browsing, the real company's site). It works without WhatsApp, so you can use it while Meta's setup is pending.

## Set it up

You need a computer with [Node.js](https://nodejs.org) 22 or newer, and about half an hour, mostly for Meta's screens.

### 1. Free AI key (2 minutes)
Sign up at [console.groq.com](https://console.groq.com) (no card) and create an API key. Optional: turn on **Settings > Data Controls > Zero Data Retention**.

### 2. WhatsApp bot (by hand; Meta doesn't let a script do this)
1. At [developers.facebook.com](https://developers.facebook.com), **My Apps > Create App**, choose the WhatsApp use case. You get a free test number.
2. Note these: **App ID** and **App secret** (App settings > Basic), **Phone number ID** and **WhatsApp Business Account ID** (WhatsApp > API Setup).
3. Make a token that doesn't expire: [business.facebook.com/settings](https://business.facebook.com/settings) > **Users > System users** > add an admin user > assign your app and WhatsApp account with full control > **Generate new token** with `whatsapp_business_messaging` and `whatsapp_business_management`, expiry **Never**. (The token on API Setup stops working after 24 hours.)
4. On **API Setup**, under **To**, add each family member's number. They'll get a code to read back to you. The test number allows up to 5.

### 3. Google link check (optional)
In [Google Cloud](https://console.cloud.google.com), enable the **Web Risk API** and create an API key. Google requires a billing account (a card), though family use stays in the free allowance. If you skip it, messages containing unfamiliar links are answered "not sure" at best.

### 4. Run the setup
Make a free [Vercel](https://vercel.com) account, then:

- **Mac:** double-click `setup.command` (first time: right-click > Open)
- **Windows:** double-click `setup.bat`
- **Or in a terminal:** `npm install && npm run setup`

It asks for the items above and the phone numbers, checks them, creates the Vercel project and database, deploys, and connects WhatsApp. If Meta refuses the automatic connection, it prints exactly what to paste where. Run it again any time to change something.

Then send "hi" to the bot number from a family phone.

### Or: one-click deploy
This deploys a copy to your own Vercel account.

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FRheaPatel%2Fscam-check&env=GROQ_API_KEY,WHATSAPP_TOKEN,WHATSAPP_APP_SECRET,WHATSAPP_VERIFY_TOKEN,ALLOWED_NUMBERS&envDescription=See%20the%20README%20for%20where%20to%20find%20each%20one&envLink=https%3A%2F%2Fgithub.com%2FRheaPatel%2Fscam-check%23set-it-up&stores=%5B%7B%22type%22%3A%22integration%22%2C%22integrationSlug%22%3A%22upstash%22%2C%22productSlug%22%3A%22upstash-kv%22%7D%5D)

`WHATSAPP_VERIFY_TOKEN` is any password you make up. `ALLOWED_NUMBERS` is digits with country code, comma separated. Afterwards, open your site to see if anything is missing, then in your Meta app under **WhatsApp > Configuration** set the callback URL to `https://YOUR-SITE/webhook`, enter the same verify token, and subscribe to **messages**.

## What it costs and its limits
- **Groq free plan:** about 30 requests a minute, 1,000 a day and 8,000 tokens a minute per model (see your account's Limits page). Plenty for a family; several screenshots within a minute may get "try again".
- **Vercel Hobby** is for non-commercial use. **Upstash** free plan is enough.
- **Meta:** test number is free. Read the WhatsApp Business Solution Terms on AI providers before opening it beyond family; keep the bot single-purpose.

## The web page
- Open `https://<your-deployment>/try`. Anyone with the link can use it.
- Protected by a one-time challenge the browser solves (a fraction of a second), a same-origin check and a hidden honeypot field, plus limits: `WEB_LIMIT_PER_VISITOR` (default 20 a day) and `WEB_LIMIT_PER_DAY` (default 200 a day in total).
- Optional footer credit: `SITE_AUTHOR` (your name) and `SITE_LINKS` (`LinkedIn|https://...,X|https://...`).

## Privacy
Messages and screenshots are held in memory for one check and never stored or logged. The database holds a hashed phone number, language, daily count and, for one hour, the names of the warning signs (for "why"). `STOP` removes them.

Message text and screenshots are sent to Groq. Codes and card or account numbers are masked in text, but **not inside a screenshot** when it is first read. Links are sent to Google if Web Risk is on.

## If a model is retired
Screenshots use a Groq preview model, which can be withdrawn at short notice. Pick another from [Groq's models](https://console.groq.com/docs/models) and set `SEE_MODEL` (or `READ_MODEL`, `JUDGE_MODEL`) in `.env`, then run setup again.

## For developers
```bash
npm test
npm run check -- "Your parcel is held, pay at http://indiapost-track.top"
npm run eval   # 30 scams + 30 real messages, after every prompt change
npm run dev
```
- Code finds the facts (`checks.ts`), the AI explains them (`reader.ts`), code has the last word (`verdict.ts`).
- Another AI service: add an entry to `src/ai/index.ts` (OpenAI-compatible) or implement `AiProvider`.
- Add brands in `src/brands.json`. The list is India-focused.

Not built yet: UPI and phone-number checks, report follow-up, voice notes, breach lookup.

## License
MIT
