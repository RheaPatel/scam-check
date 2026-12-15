// The /try page. String.raw keeps the script's backslashes (regexes) intact.
// Calm, plain design on purpose: loud red banners look like the scams we warn about.
export const pageTemplate = String.raw`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Scam Check</title>
<meta name="description" content="Check a suspicious message, link or screenshot.">
<style>
:root{--bg:#fafaf9;--card:#fff;--text:#1c1c1e;--muted:#6b6b70;--line:#e4e4e7;--accent:#2f5d8a;--soft:#f3f3f4;
--scam:#b42318;--scam-bg:#fdf1f0;--fine:#1f7a46;--fine-bg:#eff8f2;--unsure:#946200;--unsure-bg:#fdf6e7;--none:#55565b;--none-bg:#f1f1f2}
@media (prefers-color-scheme:dark){:root{--bg:#111113;--card:#1b1b1e;--text:#ececee;--muted:#9a9aa1;--line:#2c2c31;--accent:#8db4dc;--soft:#242428;
--scam:#ff8a80;--scam-bg:#2a1716;--fine:#7fd3a0;--fine-bg:#14241a;--unsure:#f0c46a;--unsure-bg:#2a2313;--none:#b4b4ba;--none-bg:#232326}}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.55 -apple-system,BlinkMacSystemFont,"Segoe UI",system-ui,sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:600px;margin:0 auto;padding:56px 20px 40px}
header{margin-bottom:28px}
.brand{display:flex;align-items:center;gap:10px;font-weight:600;font-size:15px;color:var(--muted);margin-bottom:18px}
.brand svg{width:22px;height:22px;color:var(--accent)}
h1{font-size:28px;line-height:1.2;letter-spacing:-.02em;margin:0 0 8px;font-weight:650}
.sub{color:var(--muted);margin:0}
.box{background:var(--card);border:1px solid var(--line);border-radius:18px;box-shadow:0 1px 2px rgba(0,0,0,.04);transition:border-color .15s,box-shadow .15s}
.box:focus-within{border-color:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 15%,transparent)}
.box.compact textarea{min-height:52px}.compact~.hint{display:none}
.box.drag{border-color:var(--accent);border-style:dashed}
textarea{display:block;width:100%;min-height:128px;font:inherit;color:inherit;padding:16px 18px 8px;border:0;border-radius:18px;resize:none;overflow-y:auto;max-height:50vh;outline:none;background:transparent}
textarea::placeholder{color:var(--muted)}
#prev{display:none;gap:10px;align-items:center;margin:2px 14px 0;padding:6px 6px 6px 6px;background:var(--soft);border-radius:12px;width:fit-content;max-width:calc(100% - 28px)}
#prev img{height:48px;width:48px;object-fit:cover;border-radius:8px}
#pname{font-size:14px;color:var(--muted);max-width:240px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.bar{display:flex;align-items:center;gap:6px;padding:8px 10px 10px}
.icon{display:inline-flex;align-items:center;justify-content:center;width:36px;height:36px;border:0;border-radius:10px;background:transparent;color:var(--muted);cursor:pointer}
.icon:hover{background:var(--soft);color:var(--text)}.icon svg{width:19px;height:19px}
#rm{width:28px;height:28px}
select{font:inherit;font-size:14px;color:var(--muted);border:0;background:transparent;border-radius:8px;padding:6px 4px;cursor:pointer}
select:hover{background:var(--soft);color:var(--text)}
.spacer{flex:1}
#go{display:inline-flex;align-items:center;gap:8px;font:inherit;font-size:15px;font-weight:600;padding:8px 18px;border:0;border-radius:11px;background:var(--text);color:var(--bg);cursor:pointer}
#go:disabled{opacity:.55;cursor:default}
.spin{width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:s .7s linear infinite;display:none}
#go.busy .spin{display:inline-block}@keyframes s{to{transform:rotate(1turn)}}
.hint{font-size:13px;color:var(--muted);margin:10px 4px 0}
kbd{font:inherit;font-size:12px;background:var(--soft);border-radius:4px;padding:1px 5px}
#out{margin-top:24px;display:none;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:22px 22px 20px}
.status{display:inline-flex;align-items:center;gap:8px;font-size:14px;font-weight:600;padding:5px 11px 5px 9px;border-radius:999px;margin-bottom:12px}
.status i{width:8px;height:8px;border-radius:50%;background:currentColor}
.likely_scam .status{color:var(--scam);background:var(--scam-bg)}
.looks_fine .status{color:var(--fine);background:var(--fine-bg)}
.not_sure .status{color:var(--unsure);background:var(--unsure-bg)}
.unchecked .status,.err .status{color:var(--none);background:var(--none-bg)}
.reason{font-size:17px;margin:0}
.sec{margin-top:18px;padding-top:16px;border-top:1px solid var(--line)}
.label{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:0 0 6px}
.sec p{margin:0}
ul{margin:0;padding:0;list-style:none}li{position:relative;padding-left:16px;margin:4px 0}
li::before{content:"";position:absolute;left:2px;top:.65em;width:5px;height:5px;border-radius:50%;background:var(--muted)}
.note{margin-top:14px;font-size:14px;color:var(--muted)}
details.checked{margin-top:16px;padding-top:14px;border-top:1px solid var(--line);font-size:14px;color:var(--muted)}
details.checked summary{cursor:pointer;font-weight:600;color:var(--text);border-radius:6px;outline:none}details.checked summary:focus-visible{box-shadow:0 0 0 2px var(--accent)}
.item{margin-top:12px}.itl{margin:0;font-weight:600;color:var(--text);word-break:break-all}.item ul{margin-top:2px}.item a{color:var(--accent);text-decoration:none;white-space:nowrap}.item a:hover{text-decoration:underline}
#steps{margin-top:24px;display:none;background:var(--card);border:1px solid var(--line);border-radius:18px;padding:18px 22px}
#steps li{color:var(--muted);padding-left:24px}#steps li::before{display:none}
#steps li .m{position:absolute;left:0;top:.35em;width:12px;height:12px;border-radius:50%;border:2px solid var(--line)}
#steps li.on{color:var(--text)}#steps li.on .m{border-color:var(--accent);border-right-color:transparent;animation:s .8s linear infinite}
#steps li.done .m{background:var(--accent);border-color:var(--accent)}
.by{display:flex;flex-direction:column;gap:4px;margin-bottom:16px;padding-bottom:16px;border-bottom:1px solid var(--line);color:var(--text);font-size:14px}
.by a{color:var(--accent);text-decoration:none}.by a:hover{text-decoration:underline}
footer{margin-top:48px;font-size:13px;color:var(--muted)}footer a{color:inherit}
.vh{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}
</style></head><body><main>
<header>
<div class="brand"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.7-7 9-4-1.3-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4"/></svg>Scam Check</div>
<h1>Is this message a scam?</h1>
<p class="sub">Paste a message or link, or add a screenshot. You'll get a short answer and what to do next.</p>
</header>
<form id="f" autocomplete="off">
<div class="box" id="box">
<label for="t" class="vh">Message</label>
<textarea id="t" placeholder="Paste the message or a screenshot here"></textarea>
<div id="prev"><img alt="Screenshot to check"><span id="pname"></span><button type="button" class="icon" id="rm" aria-label="Remove screenshot"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
<div class="bar">
<input type="file" id="img" class="vh" accept="image/*" tabindex="-1">
<button type="button" class="icon" id="attach" aria-label="Attach a screenshot" title="Attach a screenshot"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21.4 11.1l-9.2 9.2a6 6 0 01-8.5-8.5l9.2-9.2a4 4 0 015.7 5.7l-9.2 9.2a2 2 0 01-2.8-2.8l8.5-8.5"/></svg></button>
<label class="vh" for="lang">Reply language</label>
<select id="lang"><option value="en">English</option><option value="hi">हिंदी</option></select>
<span class="spacer"></span>
<button id="go" type="submit"><span class="spin" aria-hidden="true"></span><span id="golabel">Check</span></button>
</div></div>
<label class="vh" aria-hidden="true">Website <input id="website" tabindex="-1" autocomplete="off"></label>
<p class="hint">Press <kbd>⌘</kbd> <kbd>Enter</kbd> to check. You can also drag a screenshot in.</p>
</form>
<ul id="steps" aria-live="polite"></ul>
<section id="out" role="status" aria-live="polite"></section>
<footer>{{BY}}Nothing you paste is stored. It's sent to an AI service to check, with numbers like OTPs and card numbers hidden first. <a href="/privacy">Privacy</a></footer>
</main>
<script>
const $=id=>document.getElementById(id);
const f=$('f'),out=$('out'),go=$('go'),ta=$('t'),inp=$('img'),prev=$('prev'),box=$('box');let file=null;
const L={en:{likely_scam:'Likely a scam',looks_fine:'Looks fine',not_sure:'Not sure',unchecked:"Couldn't check",err:'Something went wrong',todo:'What to do',why:'Why',check:'Check',checking:'Checking',ph:'Paste the message or a screenshot here'},
hi:{likely_scam:'शायद धोखा है',looks_fine:'ठीक लगता है',not_sure:'पक्का नहीं',unchecked:'जाँच नहीं हो पाई',err:'कुछ गड़बड़ हुई',todo:'क्या करें',why:'क्यों',check:'जाँचें',checking:'जाँच हो रही है',ph:'संदेश या स्क्रीनशॉट यहाँ डालें'}};
const lang=()=>$('lang').value;
$('lang').onchange=()=>{$('golabel').textContent=L[lang()].check;ta.placeholder=L[lang()].ph};
const isName=v=>/^[^\n]{1,200}\.(png|jpe?g|webp|gif|heic)$/i.test(v.trim());
function setImg(x){file=x||null;inp.value='';prev.style.display=file?'flex':'none';
  if(file){prev.querySelector('img').src=URL.createObjectURL(file);$('pname').textContent=file.name&&file.name!=='image.png'?file.name:'Screenshot';if(isName(ta.value)){ta.value='';grow()}}}
const imgOf=dt=>[...((dt&&dt.files)||[])].find(x=>/^image\//.test(x.type));
$('attach').onclick=()=>inp.click();
inp.onchange=()=>setImg(inp.files[0]);
$('rm').onclick=()=>setImg(null);
ta.addEventListener('paste',e=>{const x=imgOf(e.clipboardData);if(x){e.preventDefault();setImg(x)}});
['dragenter','dragover'].forEach(t=>box.addEventListener(t,e=>{e.preventDefault();box.classList.add('drag')}));
['dragleave','drop'].forEach(t=>box.addEventListener(t,()=>box.classList.remove('drag')));
box.addEventListener('drop',e=>{const x=imgOf(e.dataTransfer);if(x){e.preventDefault();setImg(x)}});
// Grow with the text instead of a drag handle.
const grow=()=>{ta.style.height='auto';ta.style.height=ta.scrollHeight+'px'};ta.addEventListener('input',grow);
ta.addEventListener('keydown',e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey)){e.preventDefault();f.requestSubmit()}});

// Big phone screenshots are shrunk in the browser: faster, and under the upload limit.
async function shrink(x){
  if(x.size<1.2e6&&/^image\/(png|jpeg|webp)$/.test(x.type))return {blob:x,type:x.type};
  const bmp=await createImageBitmap(x);const s=Math.min(1,1800/Math.max(bmp.width,bmp.height));
  const c=document.createElement('canvas');c.width=Math.round(bmp.width*s);c.height=Math.round(bmp.height*s);
  const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(bmp,0,0,c.width,c.height);
  return {blob:await new Promise(r=>c.toBlob(r,'image/jpeg',.85)),type:'image/jpeg'};
}
const b64=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(String(r.result).split(',')[1]);r.onerror=no;r.readAsDataURL(blob)});
const hex=buf=>new Uint8Array(buf);
function zeros(h){let n=0;for(const b of h){if(b===0){n+=8;continue}n+=Math.clz32(b)-24;break}return n}
// Small proof of work: keeps scripts from hammering the checker.
async function solve(token,bits){const enc=new TextEncoder();
  for(let i=0;;i++){const h=hex(await crypto.subtle.digest('SHA-256',enc.encode(token+i)));if(zeros(h)>=bits)return String(i)}}

f.onsubmit=async e=>{e.preventDefault();
  let text=ta.value;if(file&&isName(text))text='';
  if(!file&&isName(text))return show('err',{reason:'That pasted the file name, not the picture. Paste the screenshot image, drag it in, or use the paperclip.'});
  if(!file&&!text.trim())return show('err',{reason:'Paste a message or attach a screenshot first.'});
  busy(true);
  try{
    const body={text,lang:lang(),website:$('website').value};
    if(file){const s=await shrink(file);if(s.blob.size>4.5e6)return show('err',{reason:'That screenshot is too big. Try a smaller one.'});body.image=await b64(s.blob);body.imageType=s.type}
    const ch=await (await fetch('/api/challenge',{method:'POST'})).json();
    body.token=ch.token;body.nonce=await solve(ch.token,ch.bits);
    const r=await fetch('/api/check',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
    const j=await r.json();
    j.error?show('err',{reason:j.error}):show(j.verdict,j);
  }catch(err){show('err',{reason:'Something went wrong. Try again.'})}
  finally{busy(false)}
};
const STEPS={en:{img:'Reading the screenshot',links:'Finding links and sender addresses',check:"Checking each link: real company address, website age, Google's dangerous-site list",ai:'Looking for scam tricks: urgency, money or OTP requests, prizes',done:'Writing the answer'},
hi:{img:'स्क्रीनशॉट पढ़ रहे हैं',links:'लिंक और भेजने वाले के पते ढूँढ रहे हैं',check:'हर लिंक की जाँच: असली कंपनी का पता, वेबसाइट की उम्र, Google की खतरनाक साइटों की सूची',ai:'धोखे की चालें ढूँढ रहे हैं: जल्दबाज़ी, पैसे या OTP की माँग, इनाम',done:'जवाब लिख रहे हैं'}};
let timer=null;
function steps(on){const st=$('steps');clearInterval(timer);if(!on){st.style.display='none';st.replaceChildren();return}
  const S=STEPS[lang()],keys=(file?['img']:[]).concat(['links','check','ai','done']);
  st.replaceChildren(...keys.map(k=>{const li=el('li');li.append(el('span','m'),document.createTextNode(S[k]));return li}));
  st.style.display='block';out.style.display='none';let i=0;const items=[...st.children];
  const tick=()=>{items.forEach((li,n)=>{li.className=n<i?'done':n===i?'on':''});if(i<items.length-1)i++};tick();timer=setInterval(tick,1400)}
function busy(on){steps(on);go.disabled=on;go.classList.toggle('busy',on);$('golabel').textContent=on?L[lang()].checking:L[lang()].check}
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n}
// After an answer, shrink the input so the answer is the focus; it grows back on focus.
ta.addEventListener('focus',()=>box.classList.remove('compact'));
function show(v,j){if(!ta.value.trim()){box.classList.add('compact');ta.style.height=''}const t=L[lang()];out.replaceChildren();out.className=v;
  const s=el('div','status');s.append(el('i'),document.createTextNode(t[v]||t.not_sure));out.append(s,el('p','reason',j.reason||''));
  if(j.advice){const d=el('div','sec');d.append(el('p','label',t.todo),el('p',null,j.advice));out.append(d)}
  if(j.signs&&j.signs.length){const d=el('div','sec'),u=el('ul');j.signs.forEach(x=>u.append(el('li',null,x)));d.append(el('p','label',t.why),u);out.append(d)}
  if(j.note)out.append(el('p','note',j.note));
  if(j.checked&&j.checked.length){const d=el('details','checked');d.append(el('summary',null,lang()==='hi'?'मैंने क्या जाँचा':'What I checked'));
    j.checked.forEach(it=>{const g=el('div','item');g.append(el('p','itl',it.title));const u=el('ul');
      it.facts.forEach(fct=>{const li=el('li',null,fct.text);if(fct.source){const a=el('a',null,fct.source.label+' ↗');a.href=fct.source.href;a.target='_blank';a.rel='noopener noreferrer';li.append(' · ',a)}u.append(li)});
      g.append(u);d.append(g)});out.append(d)}
  out.style.display='block';out.scrollIntoView({behavior:'smooth',block:'nearest'})}
</script></body></html>`;

export interface Author { name: string; links: { label: string; href: string }[] }

const esc = (v: string) => v.replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);

/** Reads SITE_AUTHOR ("Your Name") and SITE_LINKS ("LinkedIn|https://...,X|https://..."). */
export function authorFromEnv(env: Record<string, string | undefined> = process.env): Author | undefined {
  const name = env.SITE_AUTHOR?.trim();
  if (!name) return undefined;
  const links = (env.SITE_LINKS ?? "").split(",").map((pair) => pair.split("|").map((x) => x.trim()))
    .filter(([label, href]) => label && /^https:\/\//.test(href ?? "")).map(([label, href]) => ({ label, href }));
  return { name, links };
}

export function renderPage(author?: Author): string {
  const link = (href: string, label: string, rel = "noopener") => `<a href="${esc(href)}" rel="${rel}" target="_blank">${esc(label)}</a>`;
  const repo = link("https://github.com/RheaPatel/scam-check", "Open source on GitHub");
  if (!author) return pageTemplate.replace("{{BY}}", `<div class="by">${repo}</div>`);
  const contact = author.links.length ? `<span>Questions or feedback? Reach me on ${author.links.map((l) => link(l.href, l.label, "me noopener")).join(" or ")}.</span>` : "";
  return pageTemplate.replace("{{BY}}", `<div class="by"><span>Made by <b>${esc(author.name)}</b></span>${contact}<span>${repo}</span></div>`);
}

export const page = renderPage();
