// iso-explainer · figure.mjs
// Build "inside" figures in the anatomy style: a real object, drawn with the same kit and painters
// as the stage looks, framed as a compact card that fits the inside dialog (no page margins), in the
// stage's warm palette, following the host theme without reloading.
//
//   import { figurePage, runtime } from '<skill>/assets/figure/figure.mjs';
//   fs.writeFileSync('figures/x.html', figurePage({ title, hint, svg, live, ... }));
//
// `live` is plain JS run in the page after the kit and the painters (every export of kit.js and
// looks-core.js is in scope), plus: P (your projection), put(id, svg), readout(text), loop(fn),
// reduced (bool), onTheme(fn), $ (querySelector). See references/inside.md.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'runtime');
export * as kit from '../runtime/kit.js';
export * as paint from '../runtime/looks-core.js';

const strip = (file) => fs.readFileSync(path.join(RT, file), 'utf8').replace(/^import .*$/gm, '').replace(/^export /gm, '');
/** The kit and the painters as one script body (no modules), for the page. */
export const runtime = () => strip('kit.js') + '\n' + strip('looks-core.js');

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const CSS = `
:root{--page:#f4ebe0;--ink:#211e1b;--muted:#6f6961;--line:#ddd3c5;--accent:#5fae57;color-scheme:light}
:root[data-theme=dark]{--page:#1e1b18;--ink:#efe6d6;--muted:#a3998b;--line:#4f473d;--accent:#7fc278;color-scheme:dark}
*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--page);color:var(--ink);font:12px/1.45 "JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.fig{height:100%;display:grid;grid-template-rows:auto minmax(0,1fr) auto auto;gap:4px;padding:12px 16px 12px}
.row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;color:var(--muted);font-size:10.5px;letter-spacing:.09em;text-transform:uppercase}
.row b{color:var(--ink);font-weight:700}
.readout{color:var(--ink);font-weight:700;letter-spacing:.02em;text-transform:none;font-variant-numeric:tabular-nums;text-align:right}
.stage{min-height:0;display:grid;outline:none}
.stage svg{width:100%;height:100%;display:block}
.controls{display:flex;flex-wrap:wrap;gap:6px 18px;align-items:center;color:var(--muted);font-size:11px}
.controls label{display:flex;gap:8px;align-items:center}
.controls output{color:var(--ink);font-weight:700;min-width:4ch;font-variant-numeric:tabular-nums}
input[type=range]{accent-color:var(--accent);width:120px}
.caption{margin:2px 0 0;color:var(--muted);font-size:11px;line-height:1.5}
@media (max-width:520px){.fig{padding:10px}.row{font-size:9.5px}input[type=range]{width:90px}}
`;

// Page runtime: theme remap (same rule as the stage: lowercase hex → darkHex), live groups, the loop.
const PAGE_JS = `
const $ = (s) => document.querySelector(s);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isDarkNow = () => document.documentElement.dataset.theme === 'dark';
const themed = (s) => (isDarkNow() ? String(s).replace(/#[0-9a-f]{6}\\b|#[0-9a-f]{3}\\b/g, darkHex) : s);
const ART = $('#art'), ART_LIGHT = ART.innerHTML, LIVE = {}, themeCbs = [];
const put = (id, svg) => { LIVE[id] = svg; const n = document.getElementById(id); if (n) n.innerHTML = themed(svg); };
const readout = (t) => { $('#readout').textContent = t; $('#stage').setAttribute('aria-valuetext', t); };
const onTheme = (f) => themeCbs.push(f);
function retheme() { ART.innerHTML = themed(ART_LIGHT); for (const id in LIVE) put(id, LIVE[id]); themeCbs.forEach((f) => f()); }
new MutationObserver(retheme).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
let visible = true;
new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe($('#stage'));
// loop(fn): fn(dt, t) every frame while visible; once (dt = 0) under reduced motion.
function loop(fn) {
  if (reduced) { fn(0, 0); return; }
  let last = performance.now(), t = 0;
  const tick = (now) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; if (visible && !document.hidden) { t += dt; fn(dt, t); } requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}
if (isDarkNow()) retheme();
`;

/**
 * @param {object} o
 * @param {string} o.title        short title (top right)
 * @param {string} [o.fig]        figure tag (top left), e.g. "Fig 2"
 * @param {string} [o.hint]       interaction hint (bottom left)
 * @param {string} [o.readout]    initial live readout (bottom right)
 * @param {string} o.svg          static art: SVG markup for inside <g id="art">, plus live slots <g id="…"></g>
 * @param {number[]} o.view       [width, height] of the viewBox
 * @param {string} [o.controls]   HTML for the control row (range inputs…)
 * @param {string} [o.caption]    one true sentence under the figure
 * @param {object} o.P            the projection used to draw (passed to the live code)
 * @param {string} [o.live]       live code (see header)
 * @param {string} [o.lang]
 */
export function figurePage({ title, fig = 'Fig', hint = '', readout = '', svg, view = [640, 360], controls = '', caption = '', P, live = '', lang = 'pt-BR' }) {
  const [w, h] = view;
  const script = `(()=>{\n${runtime()}\nconst P = ${JSON.stringify(P)};\n${PAGE_JS}\n${live}\n})();`.replace(/<\/(script)/gi, '<\\/$1');
  return `<!doctype html><html lang="${esc(lang)}" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><style>${CSS}</style></head>
<body><main class="fig">
<div class="row"><span>${esc(fig)}</span><b>${esc(title)}</b></div>
<div class="stage" id="stage" tabindex="0" role="img" aria-label="${esc(title)}"><svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="xMidYMid meet" xmlns="http://www.w3.org/2000/svg"><g id="art">${svg}</g></svg></div>
<div class="row"><span>${esc(hint)}</span><span class="readout" id="readout" aria-live="polite">${esc(readout)}</span></div>
${controls ? `<div class="controls">${controls}</div>` : ''}${caption ? `<p class="caption">${caption}</p>` : ''}
</main><script>${script}</script></body></html>`;
}
