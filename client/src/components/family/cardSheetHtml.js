// Printable login cards for young learners (FND-011): one self-contained HTML page with every
// card. On screen it is a grid of cards (shown in an iframe as the preview); printed it is
// A4 pages with 8 cards each (2 x 4), dashed lines to cut along, nothing else on the page.
//
//   cardSheetHtml({ cards: [{ name, loginCode, pictures: ['dog','star','cat'] }], heading, signInUrl, labels, lang })
//
// The QR code and the printed link open the sign-in page only (no code, no name in them),
// so a lost card's QR gives nothing away; the code and pictures are what sign a child in.
import { encodeQr, qrPath } from "../teacher/qr.js";

// Same ids as server/services/managedLearners.js PICTURES and components/family/ManagedLogin.jsx.
export const PICTURE_EMOJI = {
  dog: "🐶", cat: "🐱", lion: "🦁", frog: "🐸", panda: "🐼", unicorn: "🦄",
  octopus: "🐙", apple: "🍎", star: "⭐", rocket: "🚀", rainbow: "🌈", flower: "🌸",
};
export const PICTURE_WORDS = {
  dog: "Dog", cat: "Cat", lion: "Lion", frog: "Frog", panda: "Panda", unicorn: "Unicorn",
  octopus: "Octopus", apple: "Apple", star: "Star", rocket: "Rocket", rainbow: "Rainbow", flower: "Flower",
};
export const CARDS_PER_PAGE = 8;

const esc = (x) => String(x ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function qrSvg(text) {
  try {
    const qr = encodeQr(text);
    const n = qr.size + 8;
    return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="QR" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${qrPath(qr.modules)}" fill="#000"/></svg>`;
  } catch {
    return "";
  }
}

// "learnigo.eu/login?classcode=1" -> "learnigo.eu/login": what a grown-up types.
export const shortLink = (url) => String(url || "").replace(/^https?:\/\//, "").replace(/\?.*$/, "");

const DEFAULT_LABELS = {
  myCode: "My code",
  myPictures: "My pictures, in order",
  howTo: "Go to {{link}} and tap “I have a class code”",
  scan: "or scan",
  words: PICTURE_WORDS,
};

export function cardSheetHtml({ cards = [], heading = "", signInUrl = "", labels = {}, lang = "en", title = "Login cards" } = {}) {
  const L = { ...DEFAULT_LABELS, ...labels, words: { ...PICTURE_WORDS, ...(labels.words || {}) } };
  const qr = signInUrl ? qrSvg(signInUrl) : "";
  const how = esc(L.howTo).replace("{{link}}", `<b>${esc(shortLink(signInUrl))}</b>`);
  const card = (c) => `
    <article class="card">
      <header>${heading ? `<span class="group">${esc(heading)}</span>` : "<span></span>"}${qr ? `<span class="qrBox">${qr}</span>` : ""}</header>
      <div class="name">${esc(c.name)}</div>
      <div class="label">${esc(L.myCode)}</div>
      <div class="code">${esc(c.loginCode)}</div>
      <div class="label">${esc(L.myPictures)}</div>
      <ol class="pics">${(c.pictures || []).map((p) => `<li><span class="emoji">${esc(PICTURE_EMOJI[p] || "?")}</span><span class="word">${esc(L.words[p] || p)}</span></li>`).join("")}</ol>
      ${signInUrl ? `<footer>${how}</footer>` : ""}
    </article>`;
  const pages = [];
  for (let i = 0; i < cards.length; i += CARDS_PER_PAGE) pages.push(cards.slice(i, i + CARDS_PER_PAGE));
  return `<!doctype html><html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<style>
  *{box-sizing:border-box}
  html,body{margin:0;background:#fff;color:#1d1b2f;font-family:Fredoka,"Comic Sans MS",system-ui,-apple-system,"Segoe UI",sans-serif}
  .sheet{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:14px;padding:14px}
  .card{border:2px dashed #6c5ce7;border-radius:16px;padding:10px 14px 8px;display:flex;flex-direction:column;align-items:center;text-align:center;gap:2px;break-inside:avoid;page-break-inside:avoid;background:#fff}
  .card header{display:flex;justify-content:space-between;align-items:flex-start;width:100%;min-height:0}
  .group{font-size:13px;color:#555;text-align:left;max-width:70%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .qrBox{display:flex;flex-direction:column;align-items:center}
  .qr{width:64px;height:64px}
  .name{font-size:26px;font-weight:700;line-height:1.1;margin-top:-30px;max-width:72%;overflow-wrap:anywhere}
  .label{font-size:13px;color:#555;margin-top:4px}
  .code{font-family:"Lexend","Courier New",ui-monospace,monospace;font-size:32px;font-weight:700;letter-spacing:.14em;line-height:1.1}
  .pics{list-style:none;display:flex;gap:16px;margin:2px 0 0;padding:0;counter-reset:pic}
  .pics li{display:flex;flex-direction:column;align-items:center;counter-increment:pic;position:relative}
  .pics li::before{content:counter(pic);position:absolute;top:-2px;left:-10px;font-size:12px;font-weight:700;color:#fff;background:#6c5ce7;border-radius:50%;width:18px;height:18px;line-height:18px}
  .emoji{font-size:38px;line-height:1.1}
  .word{font-size:13px;font-weight:600}
  footer{font-size:11px;color:#444;margin-top:4px}
  footer b{color:#1d1b2f}
  @page{size:A4 portrait;margin:10mm}
  @media print{
    .sheet{display:grid;grid-template-columns:92mm 92mm;grid-template-rows:repeat(4,66mm);gap:3mm 4mm;padding:0;justify-content:center;break-after:page;page-break-after:always}
    .sheet:last-child{break-after:auto;page-break-after:auto}
    .card{height:66mm;border-radius:5mm;padding:3mm 4mm 2mm;gap:.5mm;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .qr{width:17mm;height:17mm}
    .name{font-size:19pt;margin-top:-8mm}
    .label{font-size:9pt;margin-top:1mm}
    .code{font-size:23pt}
    .emoji{font-size:24pt}
    .word{font-size:9pt}
    .group{font-size:9pt}
    footer{font-size:8pt;margin-top:auto}
  }
</style></head><body>
${pages.map((p) => `<section class="sheet">${p.map(card).join("")}</section>`).join("\n")}
</body></html>`;
}
