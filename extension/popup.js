import { server } from "./config.js";

const $ = (id) => document.getElementById(id);
const L = {
  en: { likely_scam: "Likely a scam", looks_fine: "Looks fine", not_sure: "Not sure", unchecked: "Couldn't check", err: "Something went wrong", todo: "What to do", why: "Why", checked: "What I checked", again: "Check something else",
    steps: { img: "Reading the screenshot", links: "Finding links and sender addresses", check: "Checking each link: real address, website age, Google's list", ai: "Looking for scam tricks", done: "Writing the answer" } },
  hi: { likely_scam: "शायद धोखा है", looks_fine: "ठीक लगता है", not_sure: "पक्का नहीं", unchecked: "जाँच नहीं हो पाई", err: "कुछ गड़बड़ हुई", todo: "क्या करें", why: "क्यों", checked: "मैंने क्या जाँचा", again: "कुछ और जाँचें",
    steps: { img: "स्क्रीनशॉट पढ़ रहे हैं", links: "लिंक ढूँढ रहे हैं", check: "हर लिंक की जाँच", ai: "धोखे की चालें ढूँढ रहे हैं", done: "जवाब लिख रहे हैं" } },
};
const isWindow = new URLSearchParams(location.search).has("window");
if (isWindow) document.body.classList.add("win");
const lang = () => $("lang").value;
const show = (id) => ["home", "crop", "busy", "out"].forEach((s) => ($(s).hidden = s !== id));

// ---------- talking to the server ----------
function zeros(h) { let n = 0; for (const b of h) { if (b === 0) { n += 8; continue } n += Math.clz32(b) - 24; break } return n }
async function solve(token, bits) {
  const enc = new TextEncoder();
  for (let i = 0; ; i++) if (zeros(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(token + i)))) >= bits) return String(i);
}
async function check(body) {
  const base = await server();
  const ch = await (await fetch(`${base}/api/challenge`, { method: "POST" })).json();
  const nonce = await solve(ch.token, ch.bits);
  const r = await fetch(`${base}/api/check`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...body, lang: lang(), token: ch.token, nonce }) });
  return r.json();
}

// ---------- progress and results ----------
let timer;
function progress(hasImage) {
  const S = L[lang()].steps, keys = (hasImage ? ["img"] : []).concat(["links", "check", "ai", "done"]);
  const items = keys.map((k) => { const li = el("li"); li.append(el("span", "m"), S[k]); return li });
  $("steps").replaceChildren(...items); show("busy");
  let i = 0; const tick = () => { items.forEach((li, n) => (li.className = n < i ? "done" : n === i ? "on" : "")); if (i < items.length - 1) i++ };
  tick(); clearInterval(timer); timer = setInterval(tick, 1400);
}
function el(tag, cls, text) { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n }
function render(v, j) {
  clearInterval(timer);
  const t = L[lang()], out = $("out"); out.replaceChildren(); out.className = v;
  const card = el("div"); card.style.padding = "16px";
  const s = el("div", "status"); s.append(el("i"), t[v] || t.not_sure); card.append(s, el("p", "reason", j.reason || ""));
  if (j.advice) { const d = el("div", "sec"); d.append(el("p", "label", t.todo), el("p", null, j.advice)); card.append(d) }
  if (j.signs?.length) { const d = el("div", "sec"), u = el("ul"); j.signs.forEach((x) => u.append(el("li", null, x))); d.append(el("p", "label", t.why), u); card.append(d) }
  if (j.note) card.append(el("p", "note", j.note));
  if (j.checked?.length) {
    const d = el("details"); d.append(el("summary", null, t.checked));
    for (const it of j.checked) {
      const u = el("ul");
      for (const f of it.facts) {
        const li = el("li", null, f.text);
        if (f.source && /^https:\/\//.test(f.source.href)) { const a = el("a", null, `${f.source.label} ↗`); a.href = f.source.href; a.target = "_blank"; a.rel = "noopener noreferrer"; li.append(" · ", a) }
        u.append(li);
      }
      d.append(el("p", "itl", it.title), u);
    }
    card.append(d);
  }
  const again = el("button", "ghost again", t.again); again.onclick = () => (isWindow ? window.close() : show("home"));
  out.append(card, again); show("out");
}
async function run(body) {
  progress(Boolean(body.image));
  try { const j = await check(body); j.error ? render("err", { reason: j.error }) : render(j.verdict, j) }
  catch { render("err", { reason: "Couldn't reach Scam Check. Check your connection and try again." }) }
}

// ---------- screenshot and crop ----------
let shot = null, box = null;
$("shot").onclick = async () => {
  try { shot = await chrome.tabs.captureVisibleTab({ format: "jpeg", quality: 85 }) }
  catch { return render("err", { reason: "This page can't be captured (Chrome blocks screenshots of some pages, like the Chrome Web Store and settings)." }) }
  $("img").src = shot; box = null; $("sel").style.display = "none"; $("checkSel").disabled = true; show("crop");
};
$("back").onclick = () => show("home");
const stage = $("stage");
let start = null;
stage.addEventListener("pointerdown", (e) => { const r = stage.getBoundingClientRect(); start = { x: e.clientX - r.left, y: e.clientY - r.top + stage.scrollTop }; stage.setPointerCapture(e.pointerId) });
stage.addEventListener("pointermove", (e) => {
  if (!start) return; const r = stage.getBoundingClientRect(); const x = e.clientX - r.left, y = e.clientY - r.top + stage.scrollTop;
  box = { x: Math.min(x, start.x), y: Math.min(y, start.y), w: Math.abs(x - start.x), h: Math.abs(y - start.y) };
  Object.assign($("sel").style, { display: "block", left: box.x + "px", top: box.y + "px", width: box.w + "px", height: box.h + "px" });
});
stage.addEventListener("pointerup", () => { start = null; $("checkSel").disabled = !(box && box.w > 12 && box.h > 12) });
async function imageBody(crop) {
  const img = $("img"), k = img.naturalWidth / img.clientWidth;
  const src = crop ? { x: crop.x * k, y: crop.y * k, w: crop.w * k, h: crop.h * k } : { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
  const s = Math.min(1, 1800 / Math.max(src.w, src.h)), c = document.createElement("canvas");
  c.width = Math.round(src.w * s); c.height = Math.round(src.h * s);
  c.getContext("2d").drawImage(img, src.x, src.y, src.w, src.h, 0, 0, c.width, c.height);
  return { image: c.toDataURL("image/jpeg", 0.85).split(",")[1], imageType: "image/jpeg" };
}
$("checkAll").onclick = async () => run(await imageBody(null));
$("checkSel").onclick = async () => run(await imageBody(box));

// ---------- settings and right-click ----------
(async () => {
  const { lang: saved } = await chrome.storage.sync.get("lang");
  if (saved) $("lang").value = saved;
  $("lang").onchange = () => chrome.storage.sync.set({ lang: lang() });
  $("privacy").href = `${await server()}/privacy`;
  const { pending } = await chrome.storage.session.get("pending");
  if (isWindow && pending) { await chrome.storage.session.remove("pending"); run({ text: pending.value }) }
})();
