// iso-explainer · engine.js
// Isometric SVG stage: projection, primitives, entity renderers, dark-theme remap,
// and the Stage class (scene diff -> tween timeline, auto camera, link labels, packets).
// Original implementation. Depends on icons.js and looks.js (object looks built with the vendored anatomy kit).
import { ICONS } from './icons.js';
import { LOOKS, lookOf } from './looks.js';
import { lookP, PX_PER_Z, darkHex } from './looks-core.js';

/* ───────────────────────── numbers & projection ───────────────────────── */

export const r2 = (v) => Math.round(v * 100) / 100;
export const clamp01 = (v) => Math.max(0, Math.min(1, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const EASE = {
  inOut: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  out: (t) => 1 - (1 - t) ** 3,
  back: (t) => 1 + 2.35 * (t - 1) ** 3 + 1.35 * (t - 1) ** 2,
};

// 2:1 dimetric projection. One grid unit = 28px wide x 14px tall tile.
// +x goes screen ↘ (down-right), +y goes screen ↗ (up-right), z lifts straight up.
export const iso = (x, y, z = 0) => [r2(14 * (x + y)), r2(7 * (x - y) - z)];
// Screen-aligned helper: col = one tile (28px) to the right, row = half a tile (14px) down.
export const fromColRow = (col, row) => [col + row, col - row];

// Affine maps for drawing flat 2D artwork onto planes (origin at iso(x,y,z)).
const mapRightFace = (x, y, z) => { const [a, b] = iso(x, y, z); return `matrix(1 -0.5 0 1 ${a} ${b})`; }; // plane x=const: u→+y, v→down
const mapTop = (x, y, z) => { const [a, b] = iso(x, y, z); return `matrix(1 -0.5 1 0.5 ${a} ${b})`; }; // floor: u→+y, v→+x
// Course artwork (course.art, cleaned by scripts/lib/art.mjs): name → { vb: [x, y, w, h], svg }. app.js fills it.
export const ART = {};
// The art fitted, aspect kept, inside the block's front face (plane x = x1, from y0 to y1, z from 0 to h).
function artOnFace(e, x1, y0, hy) {
  const a = ART[e.art];
  if (!a || !a.svg) return '';
  const W = 28 * hy, H = e.h, pad = Math.max(5, Math.min(W, H) * 0.14); // u = 1px along +y, v = 1px down
  return `<g class="art" transform="${mapRightFace(x1, y0, e.h)}"><svg x="${r2(pad)}" y="${r2(pad)}" width="${r2(W - 2 * pad)}" height="${r2(H - 2 * pad)}" viewBox="${a.vb.join(' ')}" preserveAspectRatio="xMidYMid meet" overflow="hidden">${a.svg}</svg></g>`;
}
const mapTopX = (x, y, z) => { const [a, b] = iso(x, y, z); return `matrix(1 0.5 -1 0.5 ${a} ${b})`; }; // floor: u→+x, v→-y

/* ───────────────────────── colours ───────────────────────── */

export const INK = '#211e1b';
export const DROP = '#1c1a17';
// Block palette: top & side gradients (light → dark). Lowercase hex = remapped in dark theme.
export const PALETTE = {
  orange: { top: ['#fee6cc', '#fcd4ad'], side: ['#f9c697', '#f3b47f'] },
  green: { top: ['#e2f2d7', '#d1e9c2'], side: ['#c3e1b2', '#b3d79f'] },
  blue: { top: ['#dfebf9', '#cde0f5'], side: ['#bcd3ef', '#a9c5e8'] },
  yellow: { top: ['#fff3d6', '#fee7b8'], side: ['#fcdb9c', '#f6cd82'] },
  purple: { top: ['#f2eaf9', '#e6dbf4'], side: ['#d9cbef', '#cbbae6'] },
  teal: { top: ['#dcf3ef', '#c7ebe4'], side: ['#b2e0d7', '#9dd3c8'] },
  rose: { top: ['#fde4e8', '#f9d0d8'], side: ['#f3bcc7', '#eaa8b6'] },
  gray: { top: ['#f1ede7', '#e5dfd6'], side: ['#d9d2c7', '#cbc3b7'] },
  slab: { top: ['#f7f0e7', '#f0e7dc'], side: ['#ece2d5', '#e3d7c8'] },
};
export const TONES = {
  paper: { bg: '#fbf6ef', fg: INK },
  red: { bg: '#f8d5cf', fg: '#8f2a22' },
  green: { bg: '#dcefd2', fg: '#24521c' },
  amber: { bg: '#fbe5bd', fg: '#6d4a0c' },
  violet: { bg: '#e7ddf5', fg: '#47306f' },
  blue: { bg: '#dbe8f7', fg: '#1f4f80' },
  gray: { bg: '#ebe5dc', fg: '#5f5850' },
};
const LEVEL = (v) => (v < 0.6 ? '#7fc278' : v < 0.85 ? '#efb041' : '#e5534b');

// Dark theme remap (darkHex) lives in looks-core.js so figures share it.
export const isDark = () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark';
export const themed = (svg) => (!svg || !isDark() ? svg : svg.replace(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/g, darkHex));

/* ───────────────────────── text & icons ───────────────────────── */

const esc = (s) => String(s ?? '').replace(/&(?![a-z#0-9]+;)/gi, '&amp;').replace(/</g, '&lt;');
let measureCtx = null;
const MONO_SAFE = /^[\u0000-ɏ -⯿]*$/;
export function textWidth(text, size, weight = 700) {
  text = String(text);
  if (MONO_SAFE.test(text) || typeof document === 'undefined') return text.length * size * 0.6; // JetBrains Mono advance = 0.6em
  measureCtx ||= document.createElement('canvas').getContext('2d');
  measureCtx.font = `${weight} ${size}px "JetBrains Mono", monospace`;
  return measureCtx.measureText(text).width;
}
const svgText = (x, y, s, size = 12.5, weight = 700, fill = INK, extra = '') =>
  `<text x="${r2(x)}" y="${r2(y)}" text-anchor="middle" font-size="${size}" font-weight="${weight}" fill="${fill}" ${extra}>${esc(s)}</text>`;

const attrs = (o) => Object.entries(o).map(([k, v]) => `${k}="${v}"`).join(' ');
const iconNodes = (name) => (ICONS[name] || ICONS.box).map(([t, a]) => `<${t} ${attrs(a)}/>`).join('');
// Icon as inline <svg> for HTML.
export function iconHTML(name, { size = 16, stroke = 1.9, cls = '' } = {}) {
  return `<svg class="i ${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${iconNodes(name)}</svg>`;
}
// Icon as <g> centred on (cx, cy) inside the stage SVG.
export function iconSVG(name, cx, cy, size = 22, { stroke = 1.9, color = INK } = {}) {
  const k = size / 24;
  return `<g transform="translate(${r2(cx - size / 2)} ${r2(cy - size / 2)}) scale(${r2(k)})" fill="none" stroke="${color}" stroke-width="${r2(stroke / k)}" stroke-linecap="round" stroke-linejoin="round">${iconNodes(name)}</g>`;
}

/* ───────────────────────── path primitives ───────────────────────── */

// Closed polygon with rounded corners (r: number or per-vertex array).
export function roundPoly(pts, r) {
  const n = pts.length, R = (i) => (Array.isArray(r) ? r[i] : r);
  const toward = (a, b, d) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, k = Math.min(d, L / 2) / L; return [a[0] + dx * k, a[1] + dy * k]; };
  let d = '';
  for (let i = 0; i < n; i++) {
    const p = pts[(i - 1 + n) % n], c = pts[i], q = pts[(i + 1) % n];
    const a = toward(c, p, R(i)), b = toward(c, q, R(i));
    d += `${i ? 'L' : 'M'}${r2(a[0])},${r2(a[1])} Q${r2(c[0])},${r2(c[1])} ${r2(b[0])},${r2(b[1])} `;
  }
  return d + 'Z';
}
// Open polyline with rounded joints.
export function roundLine(pts, r = 9) {
  let d = `M${r2(pts[0][0])},${r2(pts[0][1])}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i], [cx, cy] = pts[i + 1];
    const l1 = Math.hypot(bx - ax, by - ay), l2 = Math.hypot(cx - bx, cy - by);
    if (l1 < 0.01 || l2 < 0.01) continue;
    const k = Math.min(r, l1 / 2, l2 / 2);
    d += ` L${r2(bx + ((ax - bx) / l1) * k)},${r2(by + ((ay - by) / l1) * k)} Q${r2(bx)},${r2(by)} ${r2(bx + ((cx - bx) / l2) * k)},${r2(by + ((cy - by) / l2) * k)}`;
  }
  const z = pts[pts.length - 1];
  return d + ` L${r2(z[0])},${r2(z[1])}`;
}
export function pointInPoly([x, y], poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
// Trim the start of a polyline so it begins `gap` px outside `poly`.
export function clipStart(pts, poly, gap) {
  if (!poly || !pointInPoly(pts[0], poly)) return pts;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    if (pointInPoly(b, poly)) continue;
    let lo = 0, hi = 1;
    for (let k = 0; k < 28; k++) { const m = (lo + hi) / 2; pointInPoly([a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m], poly) ? (lo = m) : (hi = m); }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = Math.min(1, hi + gap / L);
    return [[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], ...pts.slice(i + 1)];
  }
  return pts;
}
export const clipEnd = (pts, poly, gap) => clipStart([...pts].reverse(), poly, gap).reverse();
const boxOf = (pts, pad = [0, 0, 0, 0]) => {
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  return [Math.min(...xs) - pad[0], Math.min(...ys) - pad[1], Math.max(...xs) + pad[2], Math.max(...ys) + pad[3]];
};
const overlap = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
// Length along a link's polyline: packets and the draw-in dash use it instead of getTotalLength /
// getPointAtLength, which force a style/layout pass in the middle of every frame.
const polyLen = (pts = []) => { let n = 0; for (let i = 0; i < pts.length - 1; i++) n += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); return n; };
const pointAtLen = (pts, len, d) => pointAt(pts, len ? clamp01(d / len) : 0);
function pointAt(pts, t) {
  const seg = []; let total = 0;
  for (let i = 0; i < pts.length - 1; i++) { const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); seg.push(L); total += L; }
  let d = total * t;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const k = seg[i] ? Math.min(1, d / seg[i]) : 0, [ax, ay] = pts[i], [bx, by] = pts[i + 1];
      return { x: ax + (bx - ax) * k, y: ay + (by - ay) * k, dx: (bx - ax) / (seg[i] || 1), dy: (by - ay) / (seg[i] || 1) };
    }
    d -= seg[i];
  }
  return { x: pts[0][0], y: pts[0][1], dx: 1, dy: 0 };
}
const samplePath = (pts, step = 12) => {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / step));
    for (let k = 0; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n]);
  }
  return out;
};

/* ───────────────────────── iso prism ───────────────────────── */

// Rounded box from (x0,y0) to (x1,y1), height h. Returns paths + outline polygon.
export function prism({ x0, x1, y0, y1, h, radius = 9 }) {
  const T = iso(x0, y1, h), R = iso(x1, y1, h), B = iso(x1, y0, h), L = iso(x0, y0, h);
  const Rd = iso(x1, y1, 0), Bd = iso(x1, y0, 0), Ld = iso(x0, y0, 0);
  const p = Math.max(1, Math.min(radius, h / 2 - 0.5));
  const ty = iso((x0 + x1) / 2, (y0 + y1) / 2, h)[1];
  const outline = [T, R, Rd, Bd, Ld, L];
  return {
    T, R, B, L, Rd, Bd, Ld, ty, outline,
    sil: roundPoly(outline, [radius + 1, p, p, radius + 3, p, p]),
    top: roundPoly([T, R, B, L], [radius + 1, p, 6, p]),
    sheen: roundPoly([T, R, B, L].map(([x, y]) => [x, y - 3 + (y - ty) * -0.25]), [radius + 1, p, 6, p]),
    right: roundPoly([B, R, Rd, Bd], [6, p, p, radius + 3]),
    bevel: roundLine([L, B, R], 8),
  };
}
function paintPrism(g, color, { stroke = '#484139', sw = 1 } = {}) {
  return `
    <path d="${g.sil}" fill="url(#g-${color}-side)"/>
    <path d="${g.right}" fill="#3a2a14" opacity=".06"/>
    <path d="${g.top}" fill="url(#g-${color}-top)"/>
    <path d="${g.sheen}" fill="#ffffff" opacity=".22" filter="url(#blur-sm)"/>
    <path class="prism-bevel" d="${g.bevel}" transform="translate(0 1.4)" fill="none" stroke="#ffffff" stroke-opacity=".55" stroke-width="1" stroke-linecap="round"/>
    <path class="prism-outline" d="${g.sil}" fill="none" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
}
const shadowOf = (g, h, lift, alpha) => {
  const dy = Math.min(9, 3 + h * 0.15), fade = 1 - Math.min(1, lift / 140) * 0.85;
  return `<path d="${g.sil}" transform="translate(0 ${r2(dy + lift)})" fill="#6b5236" opacity="${r2(alpha * fade)}" filter="url(#blur-lg)"/>`;
};

/* ───────────────────────── pills ───────────────────────── */

export const PILL_H = 21;
export const pillWidth = (text, size = 10.5, icon = null) =>
  Math.max(...String(text).split('\n').map((l) => textWidth(l, size))) + 18 + (icon ? 15 : 0);
export function pill(cx, cy, text, { tone = 'paper', size = 10.5, icon = null } = {}) {
  const t = TONES[tone] || TONES.paper, lines = String(text).split('\n');
  const lh = Math.round(size * 1.3), h = PILL_H + (lines.length - 1) * lh;
  const tw = Math.max(...lines.map((l) => textWidth(l, size))), w = tw + 18 + (icon ? 15 : 0);
  const x = cx - w / 2, y = cy - h / 2, tx = x + 9 + (icon ? 15 : 0) + tw / 2;
  const body = lines.map((l, i) => svgText(tx, cy + size * 0.36 + (i - (lines.length - 1) / 2) * lh, l, size, 700, t.fg)).join('');
  return `<g class="pill">
    <rect x="${r2(x)}" y="${r2(y + 1.5)}" width="${r2(w)}" height="${h}" rx="10.5" fill="${DROP}" opacity=".16"/>
    <rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${h}" rx="10.5" fill="${t.bg}" stroke="#82776b" stroke-width=".85"/>
    ${icon ? iconSVG(icon, x + 15, cy, 12, { stroke: 2.2, color: t.fg }) : ''}${body}</g>`;
}
function meterPill(cx, cy, v, icon = 'cpu') {
  const x = cx - 43, y = cy - PILL_H / 2, bx = x + 23;
  return `<g class="pill">
    <rect x="${r2(x)}" y="${r2(y + 2)}" width="86" height="${PILL_H}" rx="10.5" fill="${DROP}"/>
    <rect x="${r2(x)}" y="${r2(y)}" width="86" height="${PILL_H}" rx="10.5" fill="#fbf6ef" stroke="${INK}" stroke-width="1.3"/>
    ${iconSVG(icon, x + 13, cy, 11, { stroke: 2.2, color: '#6f6961' })}
    <rect x="${r2(bx)}" y="${r2(cy - 3.5)}" width="28" height="7" rx="3.5" fill="#e6ddd0"/>
    <rect x="${r2(bx)}" y="${r2(cy - 3.5)}" width="${r2(Math.max(3, 28 * clamp01(v)))}" height="7" rx="3.5" fill="${LEVEL(v)}"/>
    <text x="${r2(x + 77)}" y="${r2(cy + 3.6)}" text-anchor="end" font-size="10.5" font-weight="800" fill="${INK}">${Math.round(clamp01(v) * 100)}%</text></g>`;
}
// Stack of meter + tags above (or below) an anchor point.
function pillStack(e, cx, y0, below) {
  const items = [];
  if (e.cpu >= 0) items.push(meterPill(cx, 0, e.cpu, e.meterIcon || 'cpu'));
  for (const t of e.tags || []) items.push(`<g opacity="${r2(e.tagFade ?? 1)}">${pill(cx, 0, t.text, t)}</g>`);
  let y = y0, out = '';
  for (const it of items) { out += `<g transform="translate(0 ${r2(y)})">${it}</g>`; y += below ? 26 : -26; }
  return { svg: out, n: items.length };
}
const pillRect = (cx, cy, text, icon, size = 10.5) => { const w = pillWidth(text, size, icon); return [cx - w / 2, cy - PILL_H / 2, cx + w / 2, cy + PILL_H / 2 + 2]; };
function stackRects(e, cx, y0, below) {
  const out = []; let y = y0;
  if (e.cpu >= 0) { out.push([cx - 43, y - PILL_H / 2, cx + 43, y + PILL_H / 2 + 2]); y += below ? 26 : -26; }
  for (const t of e.tags || []) { out.push(pillRect(cx, y, t.text, t.icon)); y += below ? 26 : -26; }
  return out;
}
const stackHalfWidth = (e) => Math.max(0, e.cpu >= 0 ? 43 : 0, ...(e.tags || []).map((t) => pillWidth(t.text, 10.5, t.icon) / 2));
const widen = (b, cx, half) => (half ? [Math.min(b[0], cx - half - 5), b[1], Math.max(b[2], cx + half + 5), b[3]] : b);

/* ───────────────────────── entity renderers ─────────────────────────
   Each returns { body, over, poly, bounds }:
   body   → depth-sorted geometry layer      over → labels/pills (always on top)
   poly   → screen outline (links clip to it) bounds → [x0,y0,x1,y1] incl. pills */

const GLYPHS = {
  server: (x, y, k = 1) => `<g transform="translate(${r2(x)} ${r2(y)}) scale(${k})" fill="none" stroke="${INK}" stroke-width="1.9" stroke-linecap="round">
    <rect x="-11" y="-10" width="22" height="8.5" rx="2.2"/><rect x="-11" y="1.5" width="22" height="8.5" rx="2.2"/>
    <path d="M-6.5 -5.75h.01M-6.5 5.75h.01" stroke-width="2.6"/><path d="M1 -5.75h5.5M1 5.75h5.5"/></g>`,
  balancer: (x, y, k = 1) => `<g transform="translate(${r2(x)} ${r2(y)}) scale(${k})" fill="none" stroke="${INK}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
    <circle cx="-8" cy="0" r="3" fill="${INK}"/><path d="M-5 0h4M-1 0C3 0 3-8 8-8M-1 0C3 0 3 8 8 8M-1 0h9"/>
    <path d="M5.5-10.5l3 2.5-3 2.5M5.5-2.5l3 2.5-3 2.5M5.5 5.5l3 2.5-3 2.5"/></g>`,
};

export const DEFAULTS = {
  block: { s: 4, h: 46, color: 'blue', glyph: 'server', label: [], sub: '', heat: 0, dead: 0, dim: 0, opacity: 1, lift: 0, cpu: -1, tags: [], pills: 'above' },
  device: { form: 'laptop', w: 6, d: 6, dim: 0, label: '', tags: [], opacity: 1, lift: 0 },
  db: { r: 1.7, h: 38, dim: 0, color: 'purple', glyph: 'database', label: '', tags: [], opacity: 1, lift: 0, heat: 0, dead: 0, cpu: -1 },
  crowd: { count: 0, dim: 0, label: '', opacity: 1, lift: 0 },
  queue: { n: 0, dim: 0, gap: 1, dir: [0, -1], opacity: 1, color: '#efb041' },
  zone: { label: '', dim: 0, tone: 'paper', opacity: 1 },
  ghost: { s: 6, dim: 0, h: 90, opacity: 1, label: '' },
  panel: { title: '', icon: 'sparkles', lines: [], bars: [], w: 0, opacity: 1, lift: 0, corner: null },
};

// A block drawn as a look: the object stands on a plinth in the block's colour; state overlays
// (heat, dead, dim) and pills work as for plain blocks; the label moves to a plate below.
const lookCache = new Map();
const LOOK_SIZE = new Set(['s', 'd', 'w', 'r']);
const lookKey = (name, e) => `${name}|${e.d ?? e.s ?? e.r * 2}|${e.w ?? e.s ?? e.r * 2}|${e.color}|${e.items ?? ''}`;
function renderLook(e, name, se) {
  const L = LOOKS[name], d = e.d ?? e.s ?? e.r * 2, w = e.w ?? e.s ?? e.r * 2, key = lookKey(name, e);
  if (lookCache.size > 300) lookCache.clear(); // ponytail: wholesale reset, an LRU if courses ever need more
  if (!lookCache.has(key)) lookCache.set(key, L.build(e, lookP([0, 0]), PALETTE[e.color] || PALETTE.blue));
  const built = lookCache.get(key), st = se ? (se.look?.name === name ? se.look : (se.look = { name, s: L.state() })) : { s: L.state() };
  const hx = d / 2, hy = w / 2, topPx = built.env.top * PX_PER_Z, lift = e.lift;
  const g = prism({ x0: e.x - hx, x1: e.x + hx, y0: e.y - hy, y1: e.y + hy, h: topPx, radius: 9 });
  const [ox, oy] = iso(e.x, e.y, 0);
  const layers = built.layers.map((l) => (typeof l === 'string' ? l : `<g data-live="${l.live}">${l.draw(st.s, e)}</g>`)).join('');
  // live layers move on their own (stepLooks): leave them out of the key that decides a full redraw
  const still = built.layers.map((l) => (typeof l === 'string' ? l : `<g data-live="${l.live}"/>`)).join('');
  const fade = 1 - e.dead * 0.5 - e.dim * 0.35;
  const X = iso(e.x, e.y, 0)[0];
  const wrap = (layers) => `<g opacity="${r2(e.opacity)}">
    ${shadowOf(g, topPx * 0.5, lift, 0.14)}
    <g transform="translate(0 ${r2(-lift)})">
      ${e.heat > 0.01 ? `<g class="pulse"><path d="${g.sil}" fill="#f0552f" opacity="${r2(e.heat * 0.55)}" filter="url(#glow)"/></g>` : ''}
      <g class="look look--${name}" transform="translate(${r2(ox)} ${r2(oy)})" opacity="${r2(fade)}">${layers}</g>
      ${e.heat > 0.01 ? `<path d="${g.sil}" fill="#f0552f" opacity="${r2(e.heat * 0.18)}"/>` : ''}
      ${e.dead > 0.01 ? `<path d="${g.sil}" fill="#b9b2a8" opacity="${r2(e.dead * 0.55)}"/>` : ''}
      ${e.dim > 0.01 ? `<path d="${g.sil}" fill="#f4ebe0" opacity="${r2(e.dim * 0.5)}"/>` : ''}
      ${e.dead > 0.01 ? `<g opacity="${r2(e.dead)}" stroke="#c0392b" stroke-width="3.2" stroke-linecap="round"><path d="M${r2(X - 9)},${r2(g.ty - 10)} L${r2(X + 9)},${r2(g.ty + 8)} M${r2(X + 9)},${r2(g.ty - 10)} L${r2(X - 9)},${r2(g.ty + 8)}"/></g>` : ''}
    </g></g>`;
  return { body: wrap(layers), key: L.tick ? wrap(still) : undefined, live: !!L.tick, ...plated(e, g, X, lift, name === 'database' ? { ...e, cpu: -1 } : e) }; // the database shows its level in the glass gauge
}

// Name plate under the object (looks, blocks wearing art): bold name in a pill, the sub line as quiet
// text beneath it, pills stacked above (or below); returns the overlay, hit polygon, boxes and bounds.
function plated(e, g, X, lift, pe = e) {
  const labels = Array.isArray(e.label) ? e.label : e.label ? [e.label] : [];
  const name1 = labels.join(' '), ly = g.Bd[1] - lift + 15, subW = e.sub ? textWidth(e.sub, 9.5, 600) : 0;
  let over = '';
  const boxes = [boxOf(g.outline.map(([x, y]) => [x, y - lift]))];
  if (name1) {
    over += `<g opacity="${r2(e.labelFade ?? 1)}">${pill(X, ly, name1, { size: 11 })}${e.sub ? svgText(X, ly + 22, e.sub, 9.5, 600, '#6f6961', 'stroke="#f4ebe0" stroke-width="1.6" paint-order="stroke" stroke-linejoin="round"') : ''}</g>`;
    const half = Math.max(pillWidth(name1, 11), subW) / 2;
    boxes.push([X - half, ly - PILL_H / 2, X + half, ly + PILL_H / 2 + (e.sub ? 16 : 2)]);
  }
  const below = e.pills === 'below', y0 = below ? ly + 34 : g.T[1] - lift - 17;
  const stk = pillStack(pe, X, y0, below);
  over = over || stk.svg ? `<g opacity="${r2(e.opacity)}">${over}${stk.svg}</g>` : '';
  const bottom = (name1 ? (e.sub ? 46 : 32) : 14) + (below ? stk.n * 26 : 0);
  return {
    over, poly: g.outline.map(([x, y]) => [x, y - lift]),
    boxes: [...boxes, ...stackRects(pe, X, y0, below)],
    bounds: widen(boxOf(g.outline, [8, below ? 8 : 8 + Math.max(stk.n, 1) * 26, 8, bottom]), X, Math.max(stackHalfWidth(pe), name1 ? Math.max(pillWidth(name1, 11), subW) / 2 : 0)),
  };
}

function renderBlock(e, se) {
  const look = lookOf(e);
  if (look) return renderLook(e, look, se);
  const hx = (e.d ?? e.s) / 2, hy = (e.w ?? e.s) / 2;
  const g = prism({ x0: e.x - hx, x1: e.x + hx, y0: e.y - hy, y1: e.y + hy, h: e.h, radius: e.radius ?? 9 });
  const lift = e.lift, ty = g.ty;
  const X = (iso(e.x - hx, e.y + hy, e.h)[0] + iso(e.x + hx, e.y - hy, e.h)[0]) / 2;
  const art = e.art && ART[e.art] ? artOnFace(e, e.x + hx, e.y - hy, hy) : ''; // art blocks name themselves on a plate below
  const labels = art ? [] : Array.isArray(e.label) ? e.label : e.label ? [e.label] : [];
  const ly = ty + ((hx + hy) * 7 * 0.5 + e.h) * 0.4;
  let text = '';
  if (labels.length === 1 && !e.sub) text = svgText(X, ly + 4.5, labels[0], 13.5, 800);
  else if (labels.length === 1) text = svgText(X, ly, labels[0], 13.5, 800) + svgText(X, ly + 14, e.sub, 10, 600);
  else if (labels.length >= 2 && e.sub) text = svgText(X, ly - 9, labels[0], 13, 800) + svgText(X, ly + 6.5, labels[1], 13, 800) + svgText(X, ly + 20.5, e.sub, 10, 600);
  else if (labels.length >= 2) text = svgText(X, ly - 3.5, labels[0], 13, 800) + svgText(X, ly + 12, labels[1], 13, 800);
  // two name lines start higher on the face: the icon goes up and shrinks so the first line stays clear
  const two = labels.length >= 2, k = (e.s >= 6 ? 1.15 : e.s < 3.5 ? 0.8 : 1) * (two ? 0.8 : 1);
  const gy = two ? ty - (e.sub ? 9 : 6) : labels.length ? ty - 1 : ty + 2;
  const glyph = art ? '' : GLYPHS[e.glyph] ? GLYPHS[e.glyph](X, gy, k) : e.glyph ? iconSVG(e.glyph, X, gy, 24 * k, { stroke: 1.9 }) : '';
  const fade = 1 - e.dead * 0.5 - e.dim * 0.35;
  const cross = e.dead > 0.01 ? `<g opacity="${r2(e.dead)}" stroke="#c0392b" stroke-width="3.2" stroke-linecap="round"><path d="M${r2(X - 9)},${r2(ty - 10)} L${r2(X + 9)},${r2(ty + 8)} M${r2(X + 9)},${r2(ty - 10)} L${r2(X - 9)},${r2(ty + 8)}"/></g>` : '';
  const body = `<g opacity="${r2(e.opacity)}">
    ${shadowOf(g, e.h, lift, 0.18)}
    <g transform="translate(0 ${r2(-lift)})">
      ${e.heat > 0.01 ? `<g class="pulse"><path d="${g.sil}" fill="#f0552f" opacity="${r2(e.heat * 0.7)}" filter="url(#glow)"/></g>` : ''}
      ${paintPrism(g, PALETTE[e.color] ? e.color : 'blue')}
      ${art}
      ${e.heat > 0.01 ? `<path d="${g.sil}" fill="#f0552f" opacity="${r2(e.heat * 0.3)}"/>` : ''}
      ${e.dead > 0.01 ? `<path d="${g.sil}" fill="#b9b2a8" opacity="${r2(e.dead * 0.62)}"/><path d="${g.sil}" fill="none" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round"/>` : ''}
      ${e.dim > 0.01 ? `<path d="${g.sil}" fill="#f4ebe0" opacity="${r2(e.dim * 0.45)}"/>` : ''}
      <g opacity="${r2(fade)}">${e.dead > 0.5 ? '' : glyph}<g opacity="${r2(e.labelFade ?? 1)}">${text}</g></g>
      ${cross}
    </g></g>`;
  if (art) return { body, ...plated(e, g, X, lift) };
  const below = e.pills === 'below';
  const y0 = below ? g.Bd[1] - lift + 20 : g.T[1] - lift - 17;
  const st = pillStack(e, X, y0, below);
  const over = st.svg ? `<g opacity="${r2(e.opacity)}">${st.svg}</g>` : '';
  const poly = g.outline.map(([x, y]) => [x, y - lift]);
  return {
    body, over, poly,
    boxes: [boxOf(poly), ...stackRects(e, X, y0, below)],
    bounds: widen(boxOf(g.outline, below ? [8, 8, 8, 14 + st.n * 26] : [8, 8 + Math.max(st.n, 1) * 26, 8, 14]), X, stackHalfWidth(e)),
  };
}

// small flat box with three visible faces (used for laptop parts)
function boxFaces({ x0, x1, y0, y1, z0, z1 }, { top, front, left, sw = 1.5, r = 2 }) {
  const T = [iso(x0, y0, z1), iso(x0, y1, z1), iso(x1, y1, z1), iso(x1, y0, z1)];
  const F = [iso(x1, y0, z1), iso(x1, y1, z1), iso(x1, y1, z0), iso(x1, y0, z0)];
  const Lf = [iso(x0, y0, z1), iso(x1, y0, z1), iso(x1, y0, z0), iso(x0, y0, z0)];
  const O = [iso(x0, y0, z1), iso(x0, y1, z1), iso(x1, y1, z1), iso(x1, y1, z0), iso(x1, y0, z0), iso(x0, y0, z0)];
  return `<path d="${roundPoly(Lf, r)}" fill="${left}"/><path d="${roundPoly(F, r)}" fill="${front}"/><path d="${roundPoly(T, r)}" fill="${top}"/>
    <path d="${roundPoly(O, r)}" fill="none" stroke="${INK}" stroke-width="${sw}" stroke-linejoin="round"/>`;
}
const tagStackBounds = (tags = [], ax, outline) => {
  const half = Math.max(0, ...tags.map((t) => pillWidth(t.text, 10.5, t.icon) / 2));
  const xs = outline.map((p) => p[0]);
  return [Math.max(8, Math.min(...xs) - (ax - half) + 8), 18 + tags.length * 26, Math.max(8, ax + half + 8 - Math.max(...xs)), 40];
};

function renderDevice(e) {
  const x0 = e.x - e.d / 2, x1 = e.x + e.d / 2, y0 = e.y - e.w / 2, y1 = e.y + e.w / 2, lift = e.lift;
  const base = prism({ x0, x1, y0, y1, h: 16, radius: 9 });
  let art, anchor;
  if (e.form === 'phone') {
    const P = { x0: e.x - 0.2, x1: e.x + 0.25, y0: e.y - 1.2, y1: e.y + 1.2, z0: 17, z1: 80 };
    const sw = (P.y1 - P.y0) * 14, sh = P.z1 - P.z0, iw = sw - 5;
    const screen = `<rect x="2.5" y="2.5" width="${r2(iw)}" height="${r2(sh - 5)}" rx="3.5" fill="#FBF8F4"/>
      <rect x="${r2(sw / 2 - 4)}" y="3.6" width="8" height="2.2" rx="1.1" fill="#3D3935"/>
      <rect x="2.5" y="8" width="${r2(iw)}" height="7" fill="#E4D9CB"/>
      <rect x="5" y="19" width="${r2(iw * 0.62)}" height="7" rx="3" fill="#ECE6DC"/>
      <rect x="${r2(2.5 + iw * 0.32)}" y="29" width="${r2(iw * 0.6)}" height="7" rx="3" fill="#CBBAE6"/>
      <rect x="5" y="39" width="${r2(iw * 0.5)}" height="7" rx="3" fill="#ECE6DC"/>
      <rect x="5" y="${r2(sh - 12)}" width="${r2(iw - 5)}" height="5" rx="2.5" fill="#E4D9CB"/>
      <rect x="2.5" y="2.5" width="${r2(iw)}" height="${r2(sh - 5)}" rx="3.5" fill="url(#screen-glare)"/>`;
    art = `<path d="${roundPoly([iso(P.x0 - 0.5, P.y0 - 0.3, 16), iso(P.x0 - 0.5, P.y1 + 0.3, 16), iso(P.x1 + 0.9, P.y1 + 0.3, 16), iso(P.x1 + 0.9, P.y0 - 0.3, 16)], 5)}" fill="#6b5236" opacity=".16" filter="url(#blur-sm)"/>
      ${boxFaces(P, { top: '#8B8580', front: '#3D3935', left: '#6E6862', r: 3.5 })}
      <g transform="${mapRightFace(P.x1, P.y0, P.z1)}">${screen}</g>`;
    anchor = iso(P.x0, e.y, P.z1);
  } else {
    const S = { x0: x0 + 0.7, x1: x0 + 1.05, y0: y0 + 0.9, y1: y1 - 0.9, z0: 19, z1: 66 }; // lid
    const K = { x0: S.x1, x1: S.x1 + 2.7, y0: S.y0, y1: S.y1, z0: 16, z1: 19 }; // keyboard deck
    const sw = (S.y1 - S.y0) * 14, sh = S.z1 - S.z0, cols = Math.floor((sw - 6) / 4.7);
    let keys = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < cols; c++) keys += `<rect x="${r2(3 + c * 4.7)}" y="${r2(2.5 + r * 4.3)}" width="3.8" height="3.3" rx=".7"/>`;
    const iw = sw - 6.8, ih = sh - 8;
    const screen = `<rect x="3.4" y="3.4" width="${r2(iw)}" height="${r2(ih)}" rx="1.5" fill="#FBF8F4"/>
      <rect x="3.4" y="3.4" width="${r2(iw)}" height="7" rx="1.5" fill="#E4D9CB"/>
      <circle cx="6.6" cy="6.9" r="1" fill="#E5534B"/><circle cx="9.6" cy="6.9" r="1" fill="#EFB041"/><circle cx="12.6" cy="6.9" r="1" fill="#7FC278"/>
      <rect x="16" y="5" width="${r2(iw - 16)}" height="3.8" rx="1.9" fill="#FBF8F4"/>
      <rect x="7" y="14.5" width="${r2(iw - 7.2)}" height="12" rx="1.5" fill="url(#screen)"/>
      <rect x="7" y="29.5" width="${r2((iw - 7.2) * 0.62)}" height="2.6" rx="1.3" fill="#D6CCBF"/>
      <rect x="7" y="34" width="${r2((iw - 7.2) * 0.8)}" height="2.6" rx="1.3" fill="#D6CCBF"/>
      <rect x="3.4" y="3.4" width="${r2(iw)}" height="${r2(ih)}" rx="1.5" fill="url(#screen-glare)"/>`;
    art = `<path d="${roundPoly([iso(S.x0 - 0.3, S.y0 - 0.3, 16), iso(S.x0 - 0.3, S.y1 + 0.3, 16), iso(K.x1 + 0.3, K.y1 + 0.3, 16), iso(K.x1 + 0.3, K.y0 - 0.3, 16)], 6)}" fill="#6b5236" opacity=".14" filter="url(#blur-sm)"/>
      ${boxFaces(K, { top: '#efeae4', front: '#cfc8c0', left: '#ddd6ce', r: 2.5, sw: 1.4 })}
      <g transform="${mapTop(K.x0 + 0.15, K.y0, K.z1)}" fill="#fbf8f4" stroke="#b9b1a7" stroke-width=".55">${keys}<rect x="${r2(sw / 2 - 10)}" y="21.5" width="20" height="9" rx="1.6"/></g>
      ${boxFaces(S, { top: '#8B8580', front: '#3D3935', left: '#6E6862', r: 3 })}
      <g transform="${mapRightFace(S.x1, S.y0, S.z1)}">${screen}</g>`;
    anchor = iso(S.x0, (S.y0 + S.y1) / 2, S.z1);
  }
  const body = `<g opacity="${r2(e.opacity)}">${shadowOf(base, 16, lift, 0.2)}<g transform="translate(0 ${r2(-lift)})">${paintPrism(base, 'slab', { stroke: '#3b3631', sw: 1.5 })}${art}</g></g>`;
  const [lx, ly] = iso(x1, y0, 0), [ax, ay] = anchor;
  let over = e.label ? `<g opacity="${r2(e.labelFade ?? 1)}">${pill(lx, ly + 22, e.label, { icon: e.labelIcon || 'user' })}</g>` : '';
  let ty = ay - 22;
  for (const t of e.tags || []) { over += `<g transform="translate(0 ${r2(ty)})" opacity="${r2(e.tagFade ?? 1)}">${pill(ax, 0, t.text, t)}</g>`; ty -= 26; }
  over = over ? `<g opacity="${r2(e.opacity)}" transform="translate(0 ${r2(-lift)})">${over}</g>` : '';
  const dpoly = base.outline.map(([x, y]) => [x, y - lift]);
  const dboxes = [boxOf([...dpoly, [anchor[0], anchor[1] - lift]])];
  if (e.label) dboxes.push(pillRect(lx, ly + 22 - lift, e.label, 'x'));
  (e.tags || []).forEach((tg, i) => dboxes.push(pillRect(ax, ay - 22 - i * 26 - lift, tg.text, tg.icon)));
  return { body, over, poly: dpoly, boxes: dboxes, bounds: boxOf([...base.outline, anchor], tagStackBounds(e.tags, ax, base.outline)) };
}

function renderDb(e, se) {
  const look = lookOf(e);
  if (look) return renderLook(e, look, se);
  const rx = Math.SQRT2 * 14 * e.r, ry = rx / 2, [cx, cy] = iso(e.x, e.y, 0), lift = e.lift;
  const bot = cy - lift, top = bot - e.h;
  const col = PALETTE[e.color] ? e.color : 'purple';
  const shape = `M${r2(cx - rx)},${r2(top)} V${r2(bot)} A${r2(rx)},${r2(ry)} 0 0 0 ${r2(cx + rx)},${r2(bot)} V${r2(top)} Z`;
  const edge = `M${r2(cx - rx)},${r2(top)} V${r2(bot)} A${r2(rx)},${r2(ry)} 0 0 0 ${r2(cx + rx)},${r2(bot)} V${r2(top)}`;
  const fadeShadow = 1 - Math.min(1, lift / 140) * 0.85, f = e.cpu >= 0 ? clamp01(e.cpu) : 0;
  let fill = '';
  if (f > 0.004) {
    const fy = bot - f * e.h, [c1, c2] = e.cpu < 0.6 ? ['#cfe8c0', '#5fa95a'] : e.cpu < 0.85 ? ['#f9dca3', '#d99a2b'] : ['#f5bdb2', '#d9473d'];
    fill = `<path d="M${r2(cx - rx)},${r2(fy)} A${r2(rx)},${r2(ry)} 0 0 0 ${r2(cx + rx)},${r2(fy)} V${r2(bot)} A${r2(rx)},${r2(ry)} 0 0 1 ${r2(cx - rx)},${r2(bot)} Z" fill="${c1}" opacity=".92"/>
      ${f < 0.995 ? `<path d="M${r2(cx - rx + 1)},${r2(fy)} A${r2(rx - 1)},${r2(ry - 0.5)} 0 0 0 ${r2(cx + rx - 1)},${r2(fy)}" fill="none" stroke="${c2}" stroke-width="1.6" stroke-linecap="round"/>` : ''}`;
  }
  const body = `<g opacity="${r2(e.opacity)}">
    <ellipse cx="${r2(cx)}" cy="${r2(cy + 5)}" rx="${r2(rx + 3)}" ry="${r2(ry + 1)}" fill="#6b5236" opacity="${r2(0.22 * fadeShadow)}" filter="url(#blur-md)"/>
    ${e.heat > 0.01 ? `<g class="pulse"><path d="${shape}" fill="#f0552f" opacity="${r2(e.heat * 0.7)}" filter="url(#glow)"/></g>` : ''}
    <path d="${shape}" fill="url(#g-${col}-side)"/>${fill}<path d="${shape}" fill="url(#cyl-sheen)"/>
    <ellipse cx="${r2(cx)}" cy="${r2(top)}" rx="${r2(rx)}" ry="${r2(ry)}" fill="url(#g-${col}-top)"/>
    <path d="M${r2(cx - rx + 3)},${r2(top + 2.5)} A${r2(rx - 3)},${r2(ry - 2)} 0 0 0 ${r2(cx + rx - 3)},${r2(top + 2.5)}" fill="none" stroke="#ffffff" stroke-opacity=".7" stroke-width="1.4"/>
    ${e.dead > 0.01 ? `<path d="${shape}" fill="#b9b2a8" opacity="${r2(e.dead * 0.62)}"/>` : ''}
    <path d="${edge}" fill="none" stroke="${INK}" stroke-width="1.9" stroke-linejoin="round"/>
    <ellipse cx="${r2(cx)}" cy="${r2(top)}" rx="${r2(rx)}" ry="${r2(ry)}" fill="none" stroke="${INK}" stroke-width="1.9"/>
    ${e.glyph ? iconSVG(e.glyph, cx, top + ry + e.h / 2, 19, { stroke: 1.8 }) : ''}
    ${e.dead > 0.01 ? `<g opacity="${r2(e.dead)}" stroke="#c0392b" stroke-width="3.2" stroke-linecap="round"><path d="M${r2(cx - 9)},${r2(top + 8)} L${r2(cx + 9)},${r2(top + 26)} M${r2(cx + 9)},${r2(top + 8)} L${r2(cx - 9)},${r2(top + 26)}"/></g>` : ''}
  </g>`;
  const lw = e.label ? pillWidth(e.label, 10.5, 'x') : 0;
  let over = e.label ? `<g opacity="${r2(e.labelFade ?? 1)}">${pill(cx + rx + 10 + lw / 2, bot - e.h * 0.35, e.label, { icon: e.labelIcon || 'database' })}</g>` : '';
  const st = pillStack(e, cx, top - ry - 15, false);
  over += st.svg;
  over = over ? `<g opacity="${r2(e.opacity)}">${over}</g>` : '';
  const poly = [];
  for (let i = 0; i <= 8; i++) poly.push([cx - rx * Math.cos((Math.PI * i) / 8), top - ry * Math.sin((Math.PI * i) / 8)]);
  for (let i = 0; i <= 8; i++) poly.push([cx + rx * Math.cos((Math.PI * i) / 8), bot + ry * Math.sin((Math.PI * i) / 8)]);
  const boxes = [[cx - rx, top - ry, cx + rx, bot + ry], ...stackRects(e, cx, top - ry - 15, false)];
  if (e.label) boxes.push([cx + rx + 10, bot - e.h * 0.35 - PILL_H / 2, cx + rx + 10 + lw, bot - e.h * 0.35 + PILL_H / 2 + 2]);
  return { body, over, poly, boxes, bounds: widen([cx - rx - 8, top - ry - 12 - st.n * 26, cx + rx + (e.label ? lw + 18 : 8), bot + ry + 10], cx, stackHalfWidth(e)) };
}

const PEOPLE = ['#F3B47F', '#A9C5E8', '#B3D79F', '#CBBAE6', '#F6CD82'];
const hash2 = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
function person(x, y, z, a, color) {
  const [px, py] = iso(x, y, z), k = (0.35 + 0.65 * a) * 1.3;
  return `<g opacity="${r2(a)}" transform="translate(${r2(px)} ${r2(py - (1 - a) * 10)}) scale(${r2(k)})">
    <ellipse cx="0" cy="0" rx="5.6" ry="2.8" fill="#6b5236" opacity=".18"/>
    <path d="M-5.2,0 V-9 A5.2,5.2 0 0 1 5.2,-9 V0 A5.2,2.4 0 0 1 -5.2,0 Z" fill="${color}" stroke="${INK}" stroke-width="1.25"/>
    <circle cx="0" cy="-17.6" r="4.3" fill="#fdf6ec" stroke="${INK}" stroke-width="1.25"/></g>`;
}
function renderCrowd(e) {
  const g = prism({ x0: e.x0, x1: e.x1, y0: e.y0, y1: e.y1, h: 10, radius: 8 });
  const mx = (e.x0 + e.x1) / 2, my = (e.y0 + e.y1) / 2, sp = 1.75;
  const ni = Math.floor(((e.x1 - e.x0) / 2 - 0.85) / sp), nj = Math.floor(((e.y1 - e.y0) / 2 - 0.85) / sp);
  const cells = [];
  for (let i = -ni; i <= ni; i++) for (let j = -nj; j <= nj; j++) cells.push({ i, j, key: Math.abs(i) + hash2(i, j) * 1.6 });
  cells.sort((a, b) => a.key - b.key);
  const people = cells.map((c, n) => ({ ...c, a: clamp01(e.count - n) })).filter((c) => c.a > 0.01)
    .sort((a, b) => a.i - a.j - (b.i - b.j))
    .map((c) => person(mx + c.i * sp, my + c.j * sp, 10, c.a, PEOPLE[Math.abs(c.i * 3 + c.j * 7) % PEOPLE.length])).join('');
  const lift = e.lift, [lx, ly] = iso(e.x1, e.y0, 0);
  return {
    body: `<g opacity="${r2(e.opacity)}">${shadowOf(g, 10, lift, 0.2)}<g transform="translate(0 ${r2(-lift)})">${paintPrism(g, 'slab', { stroke: '#3b3631', sw: 1.5 })}${people}</g></g>`,
    over: e.label ? `<g opacity="${r2(e.opacity * (e.labelFade ?? 1))}" transform="translate(0 ${r2(-lift)})">${pill(lx, ly + 22, e.label, { icon: 'users' })}</g>` : '',
    poly: g.outline.map(([x, y]) => [x, y - lift]),
    boxes: [boxOf(g.outline, [0, 30, 0, 0]), ...(e.label ? [pillRect(lx, ly + 22, e.label, 'x')] : [])],
    bounds: boxOf(g.outline, [8, 34, 8, 40]),
  };
}
function renderQueue(e) {
  let body = ''; const pts = [];
  for (let i = Math.ceil(e.n) - 1; i >= 0; i--) {
    const a = clamp01(e.n - i), [x, y] = iso(e.x + e.dir[0] * e.gap * i, e.y + e.dir[1] * e.gap * i, 0);
    pts.push([x, y]);
    body += `<g opacity="${r2(a * e.opacity)}" transform="translate(${r2(x)} ${r2(y - (1 - a) * 8)}) scale(${r2(0.5 + a * 0.5)})"><circle r="4.6" fill="${e.color}" stroke="${INK}" stroke-width="1.5"/></g>`;
  }
  return { body, over: '', poly: null, bounds: pts.length ? boxOf(pts, [8, 8, 8, 8]) : [0, 0, 0, 0] };
}
function renderZone(e) {
  const pts = [iso(e.x0, e.y0), iso(e.x0, e.y1), iso(e.x1, e.y1), iso(e.x1, e.y0)];
  const fill = e.tone && e.tone !== 'paper' && TONES[e.tone] ? TONES[e.tone].bg : '#fffaf2';
  const label = e.label ? `<text transform="${mapTopX(e.x0 + 0.9, e.y0 + 0.55, 0)}" font-size="10.5" font-weight="800" letter-spacing="1.6" fill="#6f6961">${esc(String(e.label).toUpperCase())}</text>` : '';
  return {
    body: `<g opacity="${r2(e.opacity)}"><path d="${roundPoly(pts, 8)}" fill="${fill}" fill-opacity=".55" stroke="${INK}" stroke-opacity=".55" stroke-width="1.5" stroke-dasharray="6 5"/>${label}</g>`,
    over: '', poly: pts, bounds: boxOf(pts, [6, 6, 6, 6]),
  };
}
function renderGhost(e) {
  const x0 = e.x - e.s / 2, x1 = e.x + e.s / 2, y0 = e.y - e.s / 2, y1 = e.y + e.s / 2;
  const t = [iso(x0, y0, e.h), iso(x0, y1, e.h), iso(x1, y1, e.h), iso(x1, y0, e.h)], b = [iso(x0, y0), iso(x0, y1), iso(x1, y1), iso(x1, y0)];
  const ln = (p, q, back) => `<path d="M${p[0]},${p[1]} L${q[0]},${q[1]}" stroke="${INK}" stroke-opacity="${back ? 0.22 : 0.55}" stroke-width="1.4" stroke-dasharray="5 4" fill="none"/>`;
  const lines = [ln(t[0], t[1]), ln(t[1], t[2]), ln(t[2], t[3]), ln(t[3], t[0]), ln(b[0], b[3]), ln(b[3], b[2]), ln(t[0], b[0]), ln(t[2], b[2]), ln(t[3], b[3]), ln(b[0], b[1], 1), ln(b[1], b[2], 1), ln(t[1], b[1], 1)].join('');
  const [ux, uy] = t[2], lw = pillWidth(e.label || '', 10.5, 'x');
  return {
    body: `<g opacity="${r2(e.opacity)}">${lines}</g>`,
    over: e.label ? `<g opacity="${r2(e.opacity)}">${pill(ux + 14 + lw / 2, uy + 18, e.label, { tone: 'gray', icon: e.icon || 'triangle' })}</g>` : '',
    poly: null, bounds: boxOf([...t, ...b, [ux + 22 + lw, uy]], [8, 30, 8, 8]),
  };
}
// Panel = a docked "info card" (lines with markers, optional bar chart). Lives in screen space.
// Line markers: "= " good row, "! " bad row, "# " muted comment, **bold** inline.
function richLine(s) {
  return esc(s).split('**').map((p, i) => (i % 2 ? `<tspan font-weight="800" fill="${INK}">${p}</tspan>` : p)).join('');
}
const BAR = { green: '#9FD28F', amber: '#EFB041', red: '#E5534B', gray: '#B5AB9E', violet: '#CBBAE6', blue: '#A9C5E8' };
export function renderPanel(e) {
  const strip = (l) => l.replace(/\*\*/g, '').replace(/^[=#!] /, '');
  const labW = e.bars.length ? Math.max(...e.bars.map((b) => textWidth(b.label, 10.5))) + 14 : 0;
  const noteW = e.bars.length ? Math.max(46, ...e.bars.map((b) => textWidth(b.note || '', 10) + 12)) : 0;
  const W = Math.max(e.w, textWidth(e.title, 10) + e.title.length + 48, ...e.lines.map((l) => textWidth(strip(l), 11.5) + 30), e.bars.length ? labW + 184 + noteW : 0);
  const chartH = e.bars.length * 19;
  const H = 34 + e.lines.length * 18 + (e.bars.length ? chartH + 12 : 0) + 6;
  const w = e.boxW ?? W, h = e.boxH ?? H, x = 0, y = 0;
  let rows = '';
  e.lines.forEach((l, i) => {
    const ly = y + 34 + i * 18 + 12;
    if (l.startsWith('= ')) rows += `<rect x="${x + 10}" y="${ly - 13}" width="${W - 20}" height="18" rx="5" fill="#dcefd2"/><text x="${x + 16}" y="${ly}" font-size="11.5" font-weight="800" fill="#24521c">${richLine(l.slice(2))}</text>`;
    else if (l.startsWith('! ')) rows += `<rect x="${x + 10}" y="${ly - 13}" width="${W - 20}" height="18" rx="5" fill="#f8d5cf"/><text x="${x + 16}" y="${ly}" font-size="11.5" font-weight="800" fill="#8f2a22">${richLine(l.slice(2))}</text>`;
    else if (l.startsWith('# ')) rows += `<text x="${x + 16}" y="${ly}" font-size="10.5" font-weight="500" fill="#8b847a">${richLine(l.slice(2))}</text>`;
    else rows += `<text x="${x + 16}" y="${ly}" font-size="11.5" font-weight="500" fill="#34302b">${richLine(l)}</text>`;
  });
  let bars = '';
  if (e.bars.length) {
    const top = y + 34 + e.lines.length * 18 + 8, bx = x + 16 + labW, bw = W - 32 - labW - noteW;
    e.bars.forEach((b, i) => {
      const by = top + i * 19, from = b.from || 0, to = b.to ?? b.value ?? 1, ax = bx + from * bw, aw = Math.max(3, (to - from) * bw);
      bars += `<text x="${x + 16}" y="${r2(by + 12)}" font-size="10.5" font-weight="${b.bold ? 800 : 500}" fill="#34302b">${esc(b.label)}</text>
        <rect x="${r2(bx)}" y="${r2(by + 3)}" width="${r2(bw)}" height="11" rx="3" fill="#f1e8db"/>
        <rect x="${r2(ax)}" y="${r2(by + 3)}" width="${r2(aw)}" height="11" rx="3" fill="${BAR[b.tone || 'gray']}" stroke="${INK}" stroke-opacity=".55" stroke-width="1"/>
        <text x="${r2(ax + aw + 6)}" y="${r2(by + 12)}" font-size="10" font-weight="800" fill="${INK}">${esc(b.note || '')}</text>`;
    });
  }
  const svg = `<g opacity="${r2(e.opacity)}">
    <rect x="${x}" y="${y + 2.5}" width="${r2(w)}" height="${r2(h)}" rx="10" fill="${DROP}"/>
    <rect x="${x}" y="${y}" width="${r2(w)}" height="${r2(h)}" rx="10" fill="#fbf7f1" stroke="${INK}" stroke-width="1.4"/>
    <path d="M${x + 12},${y + 30} H${r2(x + w - 12)}" stroke="#e6ddd0" stroke-width="1"/>
    <g opacity="${r2(e.fade ?? 1)}">
      ${iconSVG(e.icon, x + 20, y + 18, 13, { stroke: 2.1, color: '#6f6961' })}
      <text x="${x + 33}" y="${y + 21.5}" font-size="10" font-weight="800" letter-spacing="1" fill="#6f6961">${esc(String(e.title).toUpperCase())}</text>
      ${rows}${bars}
    </g></g>`;
  return { body: '', over: svg, poly: null, bounds: null, size: { w: W, h: H } };
}

export const RENDER = { block: renderBlock, device: renderDevice, db: renderDb, crowd: renderCrowd, queue: renderQueue, zone: renderZone, ghost: renderGhost, panel: renderPanel };
const FLOOR = new Set(['zone']);
export const withDefaults = (e) => ({ ...DEFAULTS[e.type], ...e });
export function footprint(e) { // iso-space rect [x0,x1,y0,y1]
  if (e.type === 'crowd' || e.type === 'zone') return [e.x0, e.x1, e.y0, e.y1];
  if (e.type === 'device') return [e.x - e.d / 2, e.x + e.d / 2, e.y - e.w / 2, e.y + e.w / 2];
  if (e.type === 'db') return [e.x - e.r, e.x + e.r, e.y - e.r, e.y + e.r];
  const hx = (e.d ?? e.s ?? 4) / 2, hy = (e.w ?? e.s ?? 4) / 2;
  return [e.x - hx, e.x + hx, e.y - hy, e.y + hy];
}
export const centerOf = (e) => (e.type === 'crowd' || e.type === 'zone' ? [(e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2] : [e.x, e.y]);
const depthKey = (e) => (e.type === 'zone' ? -1e4 : e.type === 'queue' ? -1e3 : e.type === 'panel' ? 1e4 : centerOf(e)[0] - centerOf(e)[1] - (e.type === 'ghost' ? 0.5 : 0));

// Resolve a link waypoint: "id", "id+2", [x,y], ["idA","idB"] (x of A, y of B), ["id+1", 4]…
export function resolvePoint(p, centerOfId) {
  const one = (s, axis) => { const m = /^([\w.-]+?)([+-][\d.]+)?$/.exec(s); const c = centerOfId(m[1]); if (!c) throw new Error(`unknown entity "${m[1]}" in link point`); return c[axis] + (m[2] ? parseFloat(m[2]) : 0); };
  if (typeof p === 'string') return [one(p, 0), one(p, 1)];
  return [typeof p[0] === 'string' ? one(p[0], 0) : p[0], typeof p[1] === 'string' ? one(p[1], 1) : p[1]];
}

/* ───────────────────────── link labels ───────────────────────── */

const LABEL_SIZE = 9.5;
const labelBox = (text) => { const lines = String(text).split('\n'); return { w: pillWidth(text, LABEL_SIZE), h: PILL_H + (lines.length - 1) * Math.round(LABEL_SIZE * 1.3) }; };
// Candidate label spots along a path (screen px). Each: { key, cx, cy, rect }.
function labelSpots(pts, t0, w, h) {
  const out = [];
  [0, -0.08, 0.08, -0.16, 0.16, -0.24, 0.24, -0.32, 0.32, -0.4, 0.4].forEach((dt, k) => {
    const t = t0 + dt;
    if (k && (t < 0.06 || t > 0.94)) return;
    const p = pointAt(pts, t), nx = -p.dy, ny = p.dx;
    // on the line itself (pill has an opaque fill), then beside it, near and far
    out.push({ t, side: 0, gap: 0, cx: p.x, cy: p.y, rect: [p.x - w / 2, p.y - h / 2, p.x + w / 2, p.y + h / 2], drift: Math.abs(dt) + 0.1, onLine: true });
    [7, 19].forEach((gap, gi) => {
      const off = Math.abs(nx) * (w / 2) + Math.abs(ny) * (h / 2) + gap;
      [1, -1].forEach((side) => {
        const cx = p.x + nx * off * side, cy = p.y + ny * off * side;
        out.push({ t, side, gap, cx, cy, rect: [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2], drift: Math.abs(dt) + gi * 0.12 });
      });
    });
  });
  return out;
}
function spotAt(pts, pick, w, h) {
  const p = pointAt(pts, pick.t), nx = -p.dy, ny = p.dx, off = Math.abs(nx) * (w / 2) + Math.abs(ny) * (h / 2) + (pick.gap ?? 7);
  if (!pick.side) return [p.x, p.y];
  return [p.x + nx * off * pick.side, p.y + ny * off * pick.side];
}

/* ───────────────────────── Stage ───────────────────────── */

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, a = {}) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) n.setAttribute(k, v); return n; };
export const TIMING = { exit: 420, move: 820, enter: 680, stagger: 130, draw: 560 };
const MAX_ZOOM = 1.6, MIN_ZOOM = 0.3, PAD = 16, HEAD_GAP = 16;
const PKT_SPEED = 155, KIND_SPEED = { heavy: 0.7, ping: 0.85, slow: 0.32 };
const ENTER_FROM = { crowd: { count: 0, lift: 26 }, device: { lift: 40 }, ghost: {}, zone: {}, queue: { n: 0, opacity: 1 }, panel: { lift: -14 } };
const EXIT_TO = { crowd: { count: 0 }, queue: { n: 0, opacity: 1 }, ghost: {}, zone: {}, panel: { lift: -10 } };
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

function defsSVG(gridPatternId) {
  let g = '';
  for (const [k, c] of Object.entries(PALETTE)) {
    g += `<linearGradient id="g-${k}-top" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${c.top[0]}"/><stop offset="1" stop-color="${c.top[1]}"/></linearGradient>
      <linearGradient id="g-${k}-side" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.side[0]}"/><stop offset="1" stop-color="${c.side[1]}"/></linearGradient>`;
  }
  return `${g}
    <linearGradient id="screen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E3D6F3"/><stop offset="1" stop-color="#C9B5E6"/></linearGradient>
    <linearGradient id="screen-glare" x1="0" y1="0" x2="1" y2="0.6"><stop offset="0" stop-color="#FFFFFF" stop-opacity=".35"/><stop offset=".45" stop-color="#FFFFFF" stop-opacity="0"/></linearGradient>
    <linearGradient id="cyl-sheen" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#ffffff" stop-opacity="0"/><stop offset=".3" stop-color="#ffffff" stop-opacity=".35"/><stop offset=".55" stop-color="#ffffff" stop-opacity=".05"/><stop offset="1" stop-color="#4b2f6b" stop-opacity=".08"/></linearGradient>
    <filter id="blur-sm" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>
    <filter id="blur-md" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="4"/></filter>
    <filter id="blur-lg" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="6.5"/></filter>
    <filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="9"/></filter>
    <marker id="arrow" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="5.2" markerHeight="5.2" orient="auto-start-reverse" markerUnits="strokeWidth"><path d="M1,1.2 L9,5 L1,8.8 Z" fill="${INK}" stroke="${INK}" stroke-width="1" stroke-linejoin="round"/></marker>
    <marker id="arrow-muted" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="5.2" markerHeight="5.2" orient="auto-start-reverse" markerUnits="strokeWidth"><path d="M1,1.2 L9,5 L1,8.8 Z" fill="#a59c90" stroke="#a59c90" stroke-width="1" stroke-linejoin="round"/></marker>
    <marker id="arrow-red" viewBox="0 0 10 10" refX="8.6" refY="5" markerWidth="5.2" markerHeight="5.2" orient="auto-start-reverse" markerUnits="strokeWidth"><path d="M1,1.2 L9,5 L1,8.8 Z" fill="#c0392b" stroke="#c0392b" stroke-width="1" stroke-linejoin="round"/></marker>
    <pattern id="${gridPatternId}" patternUnits="userSpaceOnUse" x="0" y="-7" width="28" height="14"><path d="M0 7 L14 0 L28 7 L14 14 Z" fill="none" stroke="#a8916f" stroke-opacity=".3" stroke-width=".8"/></pattern>`;
}

let stageCount = 0;
export class Stage {
  constructor(host, { reducedMotion = false } = {}) {
    this.host = host;
    this.reduced = reducedMotion;
    // Fragment IDs resolve across the document, including when two SVG stages are open.
    const gridId = `isx-grid-${++stageCount}`, fadeId = `${gridId}-fade`, maskId = `${gridId}-mask`;
    this.gridPatternId = `${gridId}-pattern`;
    this.svg = el('svg', { class: 'stage-svg', xmlns: NS, preserveAspectRatio: 'xMidYMid meet', role: 'img' });
    this.svg.innerHTML = `<defs class="defs-theme">${themed(defsSVG(this.gridPatternId))}</defs>
      <defs><radialGradient id="${fadeId}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff"/><stop offset=".42" stop-color="#fff" stop-opacity=".92"/><stop offset=".78" stop-color="#fff" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>
      <mask id="${maskId}" maskUnits="userSpaceOnUse" x="-6000" y="-6000" width="12000" height="12000"><rect x="-6000" y="-6000" width="12000" height="12000" fill="url(#${fadeId})"/></mask></defs>
      <g class="world"><rect class="stage-grid" x="-6000" y="-6000" width="12000" height="12000" fill="url(#${this.gridPatternId})" mask="url(#${maskId})"/>
      <g class="layer-floor"></g><g class="layer-links"></g><g class="layer-packets"></g><g class="layer-ents"></g><g class="layer-over"></g></g><g class="layer-hud"></g>`;
    host.appendChild(this.svg);
    const q = (s) => this.svg.querySelector(s);
    this.world = q('.world');
    this.L = { floor: q('.layer-floor'), links: q('.layer-links'), packets: q('.layer-packets'), ents: q('.layer-ents'), over: q('.layer-over'), hud: q('.layer-hud') };
    this.fadeGrad = q(`#${fadeId}`);
    this.defs = q('.defs-theme');
    this.ents = new Map(); this.links = new Map(); this.plans = new Map();
    this.scenes = []; this.scene = null; this.flows = []; this.packets = [];
    this.anim = null; this.paused = false; this.view = null; this.blend = null;
    this.showCards = true; this.hudScale = 1.12; this.last = performance.now();
    this.onCards = null; this.onView = null; this.onSwipe = null; this.onSettle = null;
    this.size = '';
    this.onInspect = null;
    this.ro = new ResizeObserver(() => { const s = `${host.clientWidth}x${host.clientHeight}`; if (s !== this.size) { this.size = s; this.refit(); } });
    this.ro.observe(host);
    this.gestures();
    // entities with `inside` open their drill-down on click / Enter
    const pick = (ev) => { const g = ev.target.closest?.('[data-id]'); const e = g && this.ents.get(g.dataset.id); return e && e.cur.inside ? e : null; };
    this.svg.addEventListener('click', (ev) => {
      const e = pick(ev);
      if (e) { ev.stopPropagation(); this.onInspect?.(e.id, e.cur); return; }
      const g = ev.target.closest?.('[data-id]'), other = g && this.ents.get(g.dataset.id);
      if (other && !['zone', 'queue', 'panel'].includes(other.cur.type)) this.onPlainClick?.(other.id, other.cur);
    });
    this.svg.addEventListener('keydown', (ev) => { if (ev.key !== 'Enter' && ev.key !== ' ') return; const e = pick(ev); if (e) { ev.preventDefault(); ev.stopPropagation(); this.onInspect?.(e.id, e.cur); } });
    // off-screen (scrolled away, or covered by an inside view: app.js sets suspended) the stage idles
    this.io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([en]) => { this.offscreen = !en.isIntersecting; }) : null;
    this.io?.observe(this.svg);
    const loop = (t) => {
      if (this.dead) return;
      if ((this.offscreen || this.suspended) && !this.anim) this.last = t; else this.tick(t);
      this.svg.classList.toggle('is-anim', !!this.anim);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  destroy() { this.dead = true; this.ro.disconnect(); this.io?.disconnect(); this.clear(); this.svg.remove(); }
  // Zoom the camera into one entity (used before opening its inside view).
  focusOn(id, k = 2.4) {
    const e = this.ents.get(id); if (!e?.bounds) return;
    const [x0, y0, x1, y1] = e.poly ? [Math.min(...e.poly.map((p) => p[0])), Math.min(...e.poly.map((p) => p[1])), Math.max(...e.poly.map((p) => p[0])), Math.max(...e.poly.map((p) => p[1]))] : e.bounds;
    this.setView({ k, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 }, true);
  }

  /* ── layout & camera ── */
  layoutOf(scene) {
    const ents = Object.fromEntries(Object.entries(scene.entities || {}).map(([k, v]) => [k, withDefaults(v)]));
    const center = (id) => ents[id] && centerOf(ents[id]);
    const boxes = [], polys = [], obstacles = [], texts = [], labelRects = [];
    let b = [Infinity, Infinity, -Infinity, -Infinity], panel = null;
    const grow = (r) => { b = [Math.min(b[0], r[0]), Math.min(b[1], r[1]), Math.max(b[2], r[2]), Math.max(b[3], r[3])]; };
    const shapes = {};
    // Focus steps (docs/story "dim" pattern): the camera frames what is in focus; dimmed context stays
    // visible around it but does not shrink the picture. Without focus, everything is framed.
    const inFocus = (e) => (e.dim || 0) < 0.5;
    const focusing = Object.values(ents).filter((e) => e.type !== 'panel' && e.type !== 'zone').some((e) => !inFocus(e))
      && Object.values(ents).filter((e) => e.type !== 'panel' && e.type !== 'zone' && inFocus(e)).length >= 2;
    for (const [id, e] of Object.entries(ents)) {
      if (e.type === 'panel') { if (this.showCards) panel = { ...renderPanel(e).size, corner: e.corner }; continue; }
      const r = RENDER[e.type](e);
      shapes[id] = r.poly; if (!focusing || (inFocus(e) && e.type !== 'zone')) grow(r.bounds); boxes.push(r.bounds);
      if (e.type !== 'zone') { const bx = r.boxes || [r.bounds]; obstacles.push(bx[0]); texts.push(...bx.slice(1)); }
      if (r.poly && e.type !== 'zone') polys.push(r.poly);
    }
    const paths = {}; const samples = [];
    for (const [id, l] of Object.entries(scene.links || {})) {
      if (!ents[l.from] || (l.to && !ents[l.to])) continue;
      let pts = l.pts.map((p) => iso(...resolvePoint(p, center)));
      pts = clipStart(pts, shapes[l.from], 3);
      if (l.to) pts = clipEnd(pts, shapes[l.to], l.heads === 'none' ? 3 : 4);
      paths[id] = pts;
      const framed = !focusing || (!l.dim && inFocus(ents[l.from]) && (!l.to || inFocus(ents[l.to])));
      for (const [x, y] of samplePath(pts)) { samples.push([x, y, id]); if (framed) grow([x - 3, y - 3, x + 3, y + 3]); }
    }
    const picks = {};
    for (const [id, l] of Object.entries(scene.links || {})) {
      if (!l.label || !paths[id]) continue;
      const { w, h } = labelBox(l.label);
      let best = null;
      for (const s of labelSpots(paths[id], l.labelAt ?? 0.5, w, h)) {
        let cost = s.drift * 90 + (s.side < 0 ? 2 : 0) + (s.onLine ? 12 : 0);
        const pad = [s.rect[0] - 3, s.rect[1] - 3, s.rect[2] + 3, s.rect[3] + 3];
        for (const o of obstacles) { const a = overlap(pad, o); if (a) cost += 240 + a / 2; } // a label on an object hides the object: as bad as two labels on each other
        for (const o of texts) { const a = overlap(pad, o); if (a) cost += 260 + a / 2; }
        for (const o of labelRects) { const a = overlap([s.rect[0] - 4, s.rect[1] - 4, s.rect[2] + 4, s.rect[3] + 4], o); if (a) cost += 300 + a / 2; }
        for (const [x, y, lid] of samples) if (lid !== id && x > s.rect[0] - 3 && x < s.rect[2] + 3 && y > s.rect[1] - 3 && y < s.rect[3] + 3) cost += 14;
        if (!best || cost < best.cost) best = { ...s, cost };
      }
      picks[id] = { t: best.t, side: best.side, gap: best.gap };
      labelRects.push(best.rect); if (!focusing || !l.dim) grow([best.rect[0] - 2, best.rect[1] - 2, best.rect[2] + 2, best.rect[3] + 4]);
    }
    if (b[0] === Infinity) b = [-100, -60, 100, 60];
    return { b, boxes: [...obstacles, ...texts, ...labelRects], polys, panel, picks };
  }
  panelRect(corner, size) {
    const W = this.host.clientWidth, H = this.host.clientHeight, w = size.w * this.hudScale, h = (size.h + 4) * this.hudScale;
    const x = corner[1] === 'l' ? 10 : W - 10 - w, y = corner[0] === 't' ? HEAD_GAP : H - 10 - h;
    return [x, y, x + w, y + h];
  }
  planFor(scene, prev) {
    const lay = this.layoutOf(scene), W = Math.max(1, this.host.clientWidth), H = Math.max(1, this.host.clientHeight);
    const [x0, y0, x1, y1] = lay.b, bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0);
    const camFor = (z, ax, ay) => {
      const sx = ax === 0 ? (W - bw * z) / 2 : ax < 0 ? PAD : W - PAD - bw * z;
      const sy = ay === 0 ? (H - bh * z) / 2 : ay < 0 ? PAD : H - PAD - bh * z;
      return { x: x0 - sx / z, y: y0 - sy / z, w: W / z, h: H / z };
    };
    const snap = (z) => Math.max(MIN_ZOOM, Math.floor(z * 20 + 1e-6) / 20);
    const fit = Math.min(MAX_ZOOM, (W - 2 * PAD) / bw, (H - 2 * PAD) / bh);
    const clear = (cam, corner) => {
      const k = W / cam.w, r = this.panelRect(corner, lay.panel);
      const wr = [cam.x + (r[0] - 12) / k, cam.y + (r[1] - 12) / k, cam.x + (r[2] + 12) / k, cam.y + (r[3] + 12) / k];
      return !lay.boxes.some((bx) => hits(bx, wr));
    };
    let pick = null;
    if (!lay.panel) pick = { zoom: snap(fit), ax: 0, ay: 0, corner: null };
    else {
      const corners = lay.panel.corner ? [lay.panel.corner] : ['tr', 'br', 'tl', 'bl'];
      corners.forEach((corner, ci) => {
        const ax = corner[1] === 'l' ? 1 : -1, ay = corner[0] === 't' ? 1 : -1;
        const aligns = [[0, 0], [ax, 0], [0, ay], [ax, ay]];
        let found = null;
        for (let z = snap(fit); z >= MIN_ZOOM - 1e-6 && !found; z = Math.round((z - 0.05) * 100) / 100)
          for (const [ai, [a, c]] of aligns.entries())
            if (clear(camFor(z, a, c), corner)) { found = { zoom: z, ax: a, ay: c, corner, score: z - ai * 0.004 - ci * 0.001 + (prev && prev.corner === corner ? 0.045 : 0) }; break; }
        if (found && (!pick || found.score > pick.score)) pick = found;
      });
      pick ||= { zoom: snap(fit * 0.7), ax: -1, ay: 1, corner: lay.panel.corner || 'tr' };
    }
    let cam = camFor(pick.zoom, pick.ax, pick.ay), corner = pick.corner;
    // Camera stability: if the new content still fits the previous framing, keep it (no jitter between steps).
    if (prev) {
      const sameZ = Math.abs(prev.zoom - pick.zoom) < 1e-6, near = prev.zoom < pick.zoom && prev.zoom >= pick.zoom * 0.9;
      if (sameZ || near) {
        const c = prev.cam, m = 12 / prev.zoom;
        const inside = x0 >= c.x + m && y0 >= c.y + m && x1 <= c.x + c.w - m && y1 <= c.y + c.h - m;
        const dx = Math.abs((x0 + x1) / 2 - (c.x + c.w / 2)) / c.w, dy = Math.abs((y0 + y1) / 2 - (c.y + c.h / 2)) / c.h, lim = sameZ ? 0.12 : 0.18;
        if (inside && dx < lim && dy < lim) {
          const keep = lay.panel ? [prev.corner, 'tr', 'br', 'tl', 'bl'].filter(Boolean).find((k) => clear(c, k)) : null;
          if (!lay.panel || keep) { cam = c; corner = lay.panel ? keep : null; pick = { ...pick, zoom: prev.zoom }; }
        }
      }
    }
    const dock = lay.panel ? this.panelRect(corner, lay.panel) : null;
    return { cam, zoom: pick.zoom, corner, dock: dock && { x: dock[0], y: dock[1], corner }, picks: lay.picks, bounds: lay.b };
  }
  measure() {
    const W = this.host.clientWidth; if (!W) return false;
    this.pxW = W; // setCam runs every tween frame: reading clientWidth there forces a layout after each redraw
    this.hudScale = Math.min(1.12, Math.max(0.86, W / 780));
    const show = W >= 520;
    if (show !== this.showCards) { this.showCards = show; this.onCards?.(show); return true; }
    return false;
  }
  frame(scenes) { // precompute camera plans for a whole lesson so framing is stable across steps
    this.measure(); this.scenes = scenes; this.plans = new Map();
    let prev = null;
    for (const s of scenes) { prev = this.planFor(s, prev); this.plans.set(s, prev); }
    this.scene = scenes[0]; this.setCam(this.plans.get(scenes[0]).cam);
  }
  plan(scene) { if (!this.plans.has(scene)) this.plans.set(scene, this.planFor(scene, null)); return this.plans.get(scene); }
  displayCam(c = this.cam) {
    let t = c;
    if (this.view) { const w = c.w / this.view.k, h = c.h / this.view.k; t = { x: this.view.cx - w / 2, y: this.view.cy - h / 2, w, h }; }
    const b = this.blend; if (!b) return t;
    const k = EASE.inOut(clamp01((performance.now() - b.start) / b.dur));
    if (k >= 1) { this.blend = null; return t; }
    return { x: lerp(b.from.x, t.x, k), y: lerp(b.from.y, t.y, k), w: lerp(b.from.w, t.w, k), h: lerp(b.from.h, t.h, k) };
  }
  // moving: a tween frame. The viewBox stays where the move began and the world group carries the
  // camera as a transform; rewriting the viewBox every frame re-lays out the whole drawing (about 3x the
  // style and layout cost). Any other call commits the camera to the viewBox.
  setCam(c, moving = false) {
    this.cam = c;
    const d = this.displayCam(c), v = this.vb, cx = d.x + d.w / 2, cy = d.y + d.h / 2;
    this.fadeGrad.setAttribute('cx', r2(cx)); this.fadeGrad.setAttribute('cy', r2(cy)); this.fadeGrad.setAttribute('r', r2(d.w * 0.56));
    this.fadeGrad.setAttribute('gradientTransform', `translate(${r2(cx)} ${r2(cy)}) scale(1 0.6) translate(${r2(-cx)} ${r2(-cy)})`);
    if (moving && v) {
      const k = v.w / d.w, tx = v.x + v.w / 2 - cx * k, ty = v.y + v.h / 2 - cy * k;
      this.world.setAttribute('transform', `matrix(${k.toFixed(5)} 0 0 ${k.toFixed(5)} ${r2(tx)} ${r2(ty)})`);
      return;
    }
    this.vb = d; this.world.removeAttribute('transform');
    const pixelWidth = Math.max(1, this.pxW || this.host.clientWidth);
    this.svg.classList.toggle('is-magnified', pixelWidth > d.w);
    this.svg.setAttribute('viewBox', `${r2(d.x)} ${r2(d.y)} ${r2(d.w)} ${r2(d.h)}`);
    this.L.hud.setAttribute('transform', `translate(${r2(d.x)} ${r2(d.y)}) scale(${(d.w / pixelWidth).toFixed(5)})`);
  }
  refit() {
    if (!this.scene) return;
    this.clearView();
    const changed = this.measure(), list = this.scenes.length ? this.scenes : [this.scene];
    this.plans = new Map(); let prev = null;
    for (const s of list) { prev = this.planFor(s, prev); this.plans.set(s, prev); }
    const p = this.plan(this.scene);
    if (changed) { this.goTo(this.scene, { instant: true }); return; }
    if (this.anim) Object.assign(this.anim.cam, { to: p.cam, done: false }); else this.setCam(p.cam);
    for (const e of this.ents.values()) {
      if (e.cur.type !== 'panel' || !p.dock) continue;
      const d = { sx: p.dock.x, sy: p.dock.y, corner: p.dock.corner };
      e.cur = { ...e.cur, ...d }; if (e.tween && !e.tween.remove) e.tween.to = { ...e.tween.to, ...d };
      this.renderEntity(e);
    }
    this.updateLinks(true);
  }

  /* ── zoom & gestures ── */
  clampView(v) {
    if (!v) return null;
    const c = this.cam, px = this.host.clientWidth / c.w, maxK = Math.max(1.5, Math.min(6, 3.2 / px)), k = Math.max(1, Math.min(maxK, v.k));
    if (k <= 1.001) return null;
    const w = c.w / k, h = c.h / k;
    return { k, cx: Math.max(c.x + w / 2, Math.min(c.x + c.w - w / 2, v.cx)), cy: Math.max(c.y + h / 2, Math.min(c.y + c.h - h / 2, v.cy)) };
  }
  setView(v, animate = false) {
    const had = !!this.view, from = animate ? { ...this.displayCam() } : null;
    this.view = this.clampView(v);
    this.blend = animate ? { from, start: performance.now(), dur: 360 } : null;
    this.setCam(this.cam);
    if (had !== !!this.view) { this.host.classList.toggle('is-zoomed', !!this.view); this.onView?.(!!this.view); }
  }
  clearView() { if (!this.view && !this.blend) return; const had = !!this.view; this.view = null; this.blend = null; if (had) { this.host.classList.remove('is-zoomed'); this.onView?.(false); } }
  zoomAt(fx, fy, f) {
    const d = this.displayCam(), px = d.x + fx * d.w, py = d.y + fy * d.h, k = (this.view ? this.view.k : 1) * f, w = this.cam.w / k, h = this.cam.h / k;
    this.setView({ k, cx: px - fx * w + w / 2, cy: py - fy * h + h / 2 });
  }
  panBy(fx, fy) { if (!this.view) return; const d = this.displayCam(); this.setView({ ...this.view, cx: this.view.cx - fx * d.w, cy: this.view.cy - fy * d.h }); }
  toggleZoomAt(fx, fy) {
    if (this.view) { this.setView(null, true); return; }
    const c = this.cam, w = c.w / 2, h = c.h / 2, px = c.x + fx * c.w, py = c.y + fy * c.h;
    this.setView({ k: 2, cx: px - fx * w + w / 2, cy: py - fy * h + h / 2 }, true);
  }
  fit() { if (this.view) this.setView(null, true); }
  gestures() {
    const host = this.host, rect = () => host.getBoundingClientRect();
    const frac = (x, y) => { const r = rect(); return [(x - r.left) / r.width, (y - r.top) / r.height]; };
    const two = (t) => ({ d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY), x: (t[0].clientX + t[1].clientX) / 2, y: (t[0].clientY + t[1].clientY) / 2 });
    let g = null, tap = { at: 0, x: 0, y: 0 };
    host.addEventListener('touchstart', (ev) => {
      if (ev.touches.length >= 2) { ev.preventDefault(); g = { mode: 'two', ...two(ev.touches), pinched: true }; }
      else if (ev.touches.length === 1) { const t = ev.touches[0]; g = { mode: 'one', x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, t0: performance.now(), moved: false, pinched: false }; }
    }, { passive: false });
    host.addEventListener('touchmove', (ev) => {
      if (!g) return;
      if (ev.touches.length >= 2) {
        ev.preventDefault(); const p = two(ev.touches);
        if (g.mode !== 'two') g = { mode: 'two', ...p, pinched: true };
        const [fx, fy] = frac(p.x, p.y); if (g.d > 0) this.zoomAt(fx, fy, p.d / g.d);
        const r = rect(); this.panBy((p.x - g.x) / r.width, (p.y - g.y) / r.height); Object.assign(g, { d: p.d, x: p.x, y: p.y }); return;
      }
      if (g.mode !== 'one') return;
      const t = ev.touches[0];
      if (Math.hypot(t.clientX - g.x0, t.clientY - g.y0) > 8) g.moved = true;
      if (this.view) { ev.preventDefault(); const r = rect(); this.panBy((t.clientX - g.x) / r.width, (t.clientY - g.y) / r.height); }
      g.x = t.clientX; g.y = t.clientY;
    }, { passive: false });
    host.addEventListener('touchend', (ev) => {
      if (!g) return;
      if (ev.touches.length === 1 && g.mode === 'two') { const t = ev.touches[0]; g = { mode: 'one', x: t.clientX, y: t.clientY, x0: t.clientX, y0: t.clientY, t0: 0, moved: true, pinched: true }; return; }
      if (ev.touches.length) return;
      const now = performance.now();
      if (g.mode === 'one' && !g.pinched) {
        const t = ev.changedTouches[0], dx = t.clientX - g.x0, dy = t.clientY - g.y0;
        if (!this.view && now - g.t0 < 700 && Math.abs(dx) > 50 && Math.abs(dy) < Math.abs(dx) * 0.6) this.onSwipe?.(dx < 0 ? 1 : -1);
        else if (!g.moved && now - g.t0 < 300) {
          if (now - tap.at < 320 && Math.hypot(t.clientX - tap.x, t.clientY - tap.y) < 40) { ev.preventDefault(); const [fx, fy] = frac(t.clientX, t.clientY); this.toggleZoomAt(fx, fy); tap = { at: 0, x: 0, y: 0 }; }
          else tap = { at: now, x: t.clientX, y: t.clientY };
        }
      }
      g = null;
    });
    host.addEventListener('touchcancel', () => (g = null));
    let drag = null;
    host.addEventListener('pointerdown', (ev) => { if (ev.pointerType === 'mouse' && ev.button === 0 && this.view) { drag = { x: ev.clientX, y: ev.clientY }; host.setPointerCapture(ev.pointerId); host.classList.add('is-dragging'); } });
    host.addEventListener('pointermove', (ev) => { if (!drag) return; const r = rect(); this.panBy((ev.clientX - drag.x) / r.width, (ev.clientY - drag.y) / r.height); drag = { x: ev.clientX, y: ev.clientY }; });
    const up = () => { drag = null; host.classList.remove('is-dragging'); };
    host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
    host.addEventListener('dblclick', (ev) => { const [fx, fy] = frac(ev.clientX, ev.clientY); this.toggleZoomAt(fx, fy); });
    host.addEventListener('wheel', (ev) => {
      const unit = ev.deltaMode === 1 ? 16 : 1;
      if (ev.ctrlKey || ev.metaKey) { ev.preventDefault(); const [fx, fy] = frac(ev.clientX, ev.clientY); this.zoomAt(fx, fy, Math.exp(-ev.deltaY * unit * 0.01)); }
      else if (this.view) { ev.preventDefault(); const r = rect(); this.panBy((-ev.deltaX * unit) / r.width, (-ev.deltaY * unit) / r.height); }
    }, { passive: false });
  }

  /* ── scene transitions ── */
  clear() {
    this.finish(true);
    for (const e of this.ents.values()) { e.el.remove(); e.overEl.remove(); }
    for (const l of this.links.values()) { l.el.remove(); l.label.remove(); }
    this.ents.clear(); this.links.clear(); this.clearPackets(true); this.flows = []; this.L.floor.innerHTML = '';
  }
  goTo(scene, { instant = false } = {}) {
    this.finish(true); this.clearPackets(); this.flows = [];
    const now = performance.now(), plan = this.plan(scene), T = TIMING;
    const next = {};
    for (const [id, e] of Object.entries(scene.entities || {})) {
      if (e.type === 'panel') { if (!this.showCards || !plan.dock) continue; next.__panel = { ...withDefaults(e), sx: plan.dock.x, sy: plan.dock.y, corner: plan.dock.corner }; }
      else next[id] = withDefaults(e);
    }
    const leaving = [...this.ents.keys()].filter((id) => !next[id]);
    const moving = Object.keys(next).filter((id) => this.ents.has(id) && !same(this.ents.get(id).cur, next[id]));
    const entering = Object.keys(next).filter((id) => !this.ents.has(id)).sort((a, b) => depthKey(next[a]) - depthKey(next[b]));
    const moveDelay = leaving.length ? T.exit * 0.55 : 0;
    const enterAt = moving.length ? moveDelay + T.move * 0.75 : leaving.length ? T.exit * 0.7 : 0;
    const ready = {}; let end = 0;
    for (const id of leaving) {
      const e = this.ents.get(id);
      e.tween = { from: { ...e.cur }, to: { ...e.cur, opacity: 0, ...(EXIT_TO[e.cur.type] || { lift: -22 }) }, start: now, delay: 0, dur: T.exit, ease: EASE.inOut, remove: true };
      end = Math.max(end, T.exit);
    }
    for (const id of Object.keys(next)) {
      if (!this.ents.has(id)) continue;
      const e = this.ents.get(id);
      if (moving.includes(id)) {
        e.tween = { from: { ...e.cur }, to: next[id], start: now, delay: moveDelay, dur: T.move, ease: EASE.inOut, ...this.swapInfo(e.cur, next[id]) };
        ready[id] = moveDelay + T.move; end = Math.max(end, ready[id]);
      } else ready[id] = 0;
    }
    entering.forEach((id, i) => {
      const to = next[id], from = { ...to, opacity: 0, ...(ENTER_FROM[to.type] || { lift: 120 }) };
      const e = this.addEntity(id, from), delay = enterAt + i * T.stagger;
      e.tween = { from, to, start: now, delay, dur: T.enter, ease: EASE.out, liftEase: EASE.back, countEase: EASE.inOut };
      ready[id] = delay + T.enter * 0.8; end = Math.max(end, delay + T.enter);
    });
    for (const [id, l] of this.links) if (!scene.links?.[id]) l.tween = { from: l.opacity, to: 0, key: 'opacity', start: now, delay: 0, dur: 300, remove: true };
    let k = 0;
    for (const [id, spec] of Object.entries(scene.links || {})) {
      if (this.links.has(id)) { const l = this.links.get(id); l.spec = spec; this.linkClass(l); continue; }
      const l = this.addLink(id, spec), delay = Math.max(ready[spec.from] ?? 0, ready[spec.to] ?? 0, moveDelay + (moving.length ? T.move * 0.6 : 0)) + 60 + k * 90;
      k++; l.draw = 0; l.tween = { from: 0, to: 1, key: 'draw', start: now, delay, dur: T.draw };
      end = Math.max(end, delay + T.draw);
    }
    this.scene = scene;
    const camDelay = leaving.length ? T.exit * 0.4 : 0;
    end = Math.max(end, camDelay + T.move);
    const from = { ...this.displayCam() }; this.clearView();
    this.anim = { cam: { from, to: plan.cam, delay: camDelay, dur: T.move }, start: now, end: now + end, flows: scene.flows || [], spot: [...entering, ...moving.filter((id) => !next[id].dead || this.ents.get(id).cur.dead !== next[id].dead)] };
    if (instant || this.reduced) this.finish();
  }
  swapInfo(a, b) {
    const o = {};
    if (!same(a.tags, b.tags)) o.tagSwap = true;
    if (!same(a.label, b.label) || (a.sub || '') !== (b.sub || '')) o.labelSwap = true;
    if (a.type === 'panel') {
      const key = (p) => [p.title, p.icon, p.lines, p.bars, p.w];
      const s0 = renderPanel({ ...a, boxW: undefined, boxH: undefined }).size, s1 = renderPanel({ ...b, boxW: undefined, boxH: undefined }).size;
      o.card = { swap: !same(key(a), key(b)), w0: s0.w, h0: s0.h, w1: s1.w, h1: s1.h };
    }
    return o;
  }
  finish(silent = false) {
    if (!this.anim) return;
    for (const [id, e] of [...this.ents]) if (e.tween) { if (e.tween.remove) this.removeEntity(id); else { e.cur = e.tween.to; e.tween = null; this.renderEntity(e); } }
    for (const [id, l] of [...this.links]) if (l.tween) { if (l.tween.remove) { l.el.remove(); l.label.remove(); this.links.delete(id); } else { l[l.tween.key] = l.tween.to; l.tween = null; } }
    this.setCam(this.anim.cam.to); this.sortDepth(); this.updateLinks(true);
    const a = this.anim; this.anim = null;
    if (!silent) this.settle(a);
  }
  settle(a) {
    this.flows = a.flows.map((f) => ({ ...f, acc: 0.6, n: 0, rr: 0 }));
    for (const id of a.spot) this.spotlight(id);
    this.onSettle?.();
  }
  retheme() {
    this.defs.innerHTML = themed(defsSVG(this.gridPatternId));
    for (const e of this.ents.values()) this.renderEntity(e);
    for (const l of this.links.values()) l.labelKey = null;
    this.updateLinks(true);
  }
  addEntity(id, cur) {
    const g = el('g', { 'data-id': id, class: `ent ent--${cur.type}` }), o = el('g', { 'data-id': id });
    (FLOOR.has(cur.type) ? this.L.floor : this.L.ents).appendChild(g);
    (cur.type === 'panel' ? this.L.hud : this.L.over).appendChild(o);
    const e = { id, cur: { ...cur }, el: g, overEl: o, poly: null, tween: null };
    this.ents.set(id, e); this.renderEntity(e); return e;
  }
  removeEntity(id) { const e = this.ents.get(id); e.el.remove(); e.overEl.remove(); this.ents.delete(id); }
  renderEntity(e) {
    if (e.cur.type === 'panel') {
      const p = renderPanel(e.cur);
      e.overEl.innerHTML = `<g transform="translate(${r2(e.cur.sx || 0)} ${r2((e.cur.sy || 0) - (e.cur.lift || 0))}) scale(${r2(this.hudScale)})">${themed(p.over)}</g>`;
      e.poly = null; return;
    }
    // dim/heat tweens touch every entity at once: draw their overlays in 0.1 steps so most frames
    // reuse the last body string (the group opacity below stays continuous)
    const q = (v) => Math.round(v * 10) / 10, c = e.cur;
    const r = RENDER[c.type](c.dim || c.heat ? { ...c, dim: q(c.dim || 0), heat: q(c.heat || 0) } : c, e);
    let over = r.over;
    const insp = !!e.cur.inside && !!r.poly;
    if (insp) { // magnifier badge on the right-top corner of the outline
      const tip = r.poly.reduce((a, p) => (p[0] > a[0] + 0.5 || (Math.abs(p[0] - a[0]) <= 0.5 && p[1] < a[1]) ? p : a), r.poly[0]);
      over += `<g class="inspect-badge" opacity="${r2(e.cur.opacity ?? 1)}" transform="translate(${r2(tip[0] - 2)} ${r2(tip[1] - 6)})"><circle class="inspect-badge__ring" r="11" fill="none" stroke="#5fae57" stroke-width="1"/><circle r="10" fill="#dcefd2" stroke="#66835c" stroke-width=".9"/>${iconSVG('zoom-in', 0, 0, 12, { stroke: 1.45, color: INK })}</g>`;
    }
    // skip identical writes: a tween often re-renders an unchanged body (label swaps, the last frame)
    const dark = isDark();
    const key = r.key ?? r.body;
    if (key !== e.bodySrc || dark !== e.bodyDark) {
      e.el.innerHTML = themed(r.body); e.bodySrc = key; e.bodyDark = dark;
      e.liveEls = r.live ? Object.fromEntries([...e.el.querySelectorAll('[data-live]')].map((n) => [n.dataset.live, n])) : null;
    }
    if (over !== e.overSrc || dark !== e.overDark) { e.overEl.innerHTML = themed(over); e.overSrc = over; e.overDark = dark; }
    e.poly = r.poly; e.bounds = r.bounds;
    if (insp !== !!e.insp) {
      e.insp = insp;
      for (const n of [e.el, e.overEl]) { n.classList.toggle('is-inspectable', insp); if (insp) { n.setAttribute('tabindex', '0'); n.setAttribute('role', 'button'); } else { n.removeAttribute('tabindex'); n.removeAttribute('role'); } }
    }
    const dim = clamp01(e.cur.dim || 0);
    e.el.style.opacity = dim && e.cur.type !== 'block' ? r2(1 - dim * 0.55) : '';
    e.overEl.style.opacity = dim ? r2(1 - dim * 0.6) : '';
  }
  sortDepth() {
    const list = [...this.ents.values()].filter((e) => !FLOOR.has(e.cur.type) && e.cur.type !== 'panel').sort((a, b) => depthKey(a.cur) - depthKey(b.cur));
    const kids = [...this.L.ents.children];
    if (list.some((e, i) => kids[i] !== e.el)) for (const e of list) this.L.ents.appendChild(e.el);
  }
  spotlight(id) {
    const e = this.ents.get(id);
    if (!e || ['panel', 'queue', 'zone'].includes(e.cur.type)) return;
    const [x0, x1, y0, y1] = footprint(e.cur), m = 0.6;
    const p = el('path', { class: 'spot', d: roundPoly([iso(x0 - m, y0 - m), iso(x0 - m, y1 + m), iso(x1 + m, y1 + m), iso(x1 + m, y0 - m)], 7) });
    this.L.floor.appendChild(p); setTimeout(() => p.remove(), 1600);
  }

  /* ── links ── */
  linkClass(l) {
    l.el.setAttribute('class', `link link--${l.spec.style || 'solid'}${l.spec.dim ? ' is-dim' : ''}`);
    l.label.setAttribute('class', `link-label${l.spec.dim ? ' is-dim' : ''}`);
  }
  addLink(id, spec) {
    const p = el('path', { class: `link link--${spec.style || 'solid'}${spec.dim ? ' is-dim' : ''}` }), g = el('g', { class: `link-label${spec.dim ? ' is-dim' : ''}`, 'data-link': id });
    this.L.links.appendChild(p); this.L.over.appendChild(g);
    const l = { id, spec, el: p, label: g, draw: 1, opacity: 1, tween: null, len: 0 };
    this.links.set(id, l); return l;
  }
  updateLinks(force = false) {
    const center = (id) => this.ents.has(id) && centerOf(this.ents.get(id).cur);
    const picks = this.plans.get(this.scene)?.picks || {};
    for (const l of this.links.values()) {
      const s = l.spec;
      if (!this.ents.has(s.from) || (s.to && !this.ents.has(s.to))) continue;
      let pts = s.pts.map((p) => iso(...resolvePoint(p, center)));
      pts = clipStart(pts, this.ents.get(s.from).poly, 3);
      if (s.to) pts = clipEnd(pts, this.ents.get(s.to).poly, s.heads === 'none' ? 3 : 4);
      // geometry only changes when the endpoints move: skip the DOM write and the (layout-forcing) length query otherwise
      const d = roundLine(pts, 9);
      l.pts = pts;
      if (d !== l.d) { l.d = d; l.el.setAttribute('d', d); l.len = polyLen(pts); }
      const style = s.style || 'solid', marker = style === 'off' ? 'url(#arrow-muted)' : style === 'cut' ? 'url(#arrow-red)' : 'url(#arrow)';
      const heads = l.draw > 0.97 && style !== 'beat';
      const mk = `${heads && s.heads !== 'none' ? marker : ''}|${heads && s.heads === 'both' ? marker : ''}`;
      if (mk !== l.mk) { const [me, ms] = mk.split('|'); l.el.setAttribute('marker-end', me); l.el.setAttribute('marker-start', ms); l.mk = mk; }
      if (l.draw < 1 && style === 'solid') { l.el.style.strokeDasharray = `${r2(l.len)} ${r2(l.len)}`; l.el.style.strokeDashoffset = r2(l.len * (1 - l.draw)); l.el.style.opacity = 1; }
      else { l.el.style.strokeDasharray = ''; l.el.style.strokeDashoffset = ''; l.el.style.opacity = r2(l.opacity * (style === 'solid' ? 1 : clamp01(l.draw * 1.4))); }
      if (s.label) {
        const key = `${s.label}|${s.labelTone || ''}|${isDark()}`;
        if (l.labelKey !== key) { if (l.labelKey) l.labelBorn = performance.now(); l.label.innerHTML = themed(pill(0, 0, s.label, { tone: s.labelTone || 'paper', size: LABEL_SIZE, icon: s.labelIcon || null })); l.labelKey = key; }
        const born = l.labelBorn ? clamp01((performance.now() - l.labelBorn) / 320) : 1;
        l.label.style.opacity = r2(clamp01((l.draw - 0.6) / 0.4) * l.opacity * born);
        const { w, h } = labelBox(s.label), pick = picks[l.id] || { t: s.labelAt ?? 0.5, side: 1 };
        const [cx, cy] = spotAt(pts, pick, w + (s.labelIcon ? 15 : 0), h);
        l.lpos = l.lpos && this.anim && !force ? [lerp(l.lpos[0], cx, 0.16), lerp(l.lpos[1], cy, 0.16)] : [cx, cy];
        l.label.setAttribute('transform', `translate(${r2(l.lpos[0])} ${r2(l.lpos[1])})`);
      } else if (l.labelKey) { l.label.innerHTML = ''; l.labelKey = null; }
    }
  }

  /* ── packets ── */
  clearPackets(now = false) {
    for (const p of this.packets) { if (now) p.el.remove(); else { p.el.classList.add('pkt--leave'); setTimeout(() => p.el.remove(), 260); } }
    this.packets = [];
  }
  pickRoute(f) {
    const kind = f.pattern ? f.pattern[f.n % f.pattern.length] : f.kind || 'req';
    if (f.routes) {
      let i;
      if (f.pick === 'weights') { const w = f.routes.map((r) => r.weight ?? 1); let x = Math.random() * w.reduce((a, b) => a + b, 0); i = w.findIndex((v) => (x -= v) <= 0); if (i < 0) i = w.length - 1; }
      else { i = f.rr % f.routes.length; f.rr++; }
      f.n++; return { route: f.routes[i].path, kind: f.routes[i].kind || kind };
    }
    const route = f.route.map((seg) => {
      if (typeof seg === 'string') return seg;
      if (f.pick === 'weights') { let x = Math.random() * f.weights.reduce((a, b) => a + b, 0); for (let i = 0; i < seg.length; i++) if ((x -= f.weights[i]) <= 0) return seg[i]; return seg[seg.length - 1]; }
      const s = seg[f.rr % seg.length]; f.rr++; return s;
    });
    f.n++; return { route, kind };
  }
  spawn(f) {
    if (f.fanout) { f.n++; for (const r of f.routes) this.launch(r.path, r.kind || f.kind || 'req', f); return; }
    const { route, kind } = this.pickRoute(f); this.launch(route, kind, f);
  }
  launch(route, kind, f) {
    if (!route.every((id) => this.links.has(id))) return;
    const g = el('g', { class: `pkt pkt--${kind}` });
    g.innerHTML = kind === 'ping' || kind === 'kill' ? '<circle r="4.4"/>' : kind === 'heavy' ? '<rect x="-7" y="-7" width="14" height="14" rx="3.5"/>'
      : kind === 'write' ? '<rect x="-4.9" y="-4.9" width="9.8" height="9.8" rx="2"/>' : kind === 'msg' || kind === 'poison' ? '<rect x="-5.8" y="-5.8" width="11.6" height="11.6" rx="2.6"/>' : '<circle r="5.3"/>';
    this.L.packets.appendChild(g);
    this.packets.push({ route, seg: 0, d: 0, kind, el: g, back: false, bounce: !!f.bounce, dwell: 0, speed: f.speed || 1, hold: f.hold || 0 });
  }
  burst(x, y, kind) {
    const g = el('g', { class: `fx fx--${kind}`, transform: `translate(${r2(x)} ${r2(y)})` });
    g.innerHTML = kind === 'fail' ? '<circle r="5" class="fx-ring"/><path d="M-3.6,-3.6 L3.6,3.6 M3.6,-3.6 L-3.6,3.6" class="fx-x"/>' : '<circle r="4.3" class="fx-ring"/>';
    this.L.packets.appendChild(g); setTimeout(() => g.remove(), 700);
  }
  stepPackets(dt) {
    for (const f of this.flows) for (f.acc += dt * (f.rate ?? 1) * (this.reduced ? 0.5 : 1); f.acc >= 1; ) { f.acc--; this.spawn(f); }
    const keep = [];
    for (const p of this.packets) {
      if (p.dwell > 0) { p.dwell -= dt; if (p.dwell > 0) { keep.push(p); continue; } p.el.style.opacity = 1; if (p.back) { p.el.classList.remove('pkt--held'); p.el.classList.add('pkt--back'); } }
      const l = this.links.get(p.route[p.seg]);
      if (!l) { p.el.remove(); continue; }
      p.d += PKT_SPEED * p.speed * (KIND_SPEED[p.kind] || 1) * dt;
      const len = l.len || polyLen(l.pts), style = l.spec.style || 'solid', heads = style === 'beat' ? 'none' : l.spec.heads;
      let a = heads === 'both' ? 16 : 0, b = len - (heads === 'none' ? 0 : 16);
      if (b - a < 10) { a = 0; b = len; }
      const span = b - a;
      if (p.d >= span) {
        const end = pointAtLen(l.pts, len, p.back ? a : b);
        if (!p.back && Math.random() < (l.spec.fail || 0)) { this.burst(end.x, end.y, 'fail'); this.ping(l.spec.to, p.kind, true); p.el.remove(); continue; }
        if (!p.back) this.ping(l.spec.to, p.kind, false);
        if (!p.back && p.seg < p.route.length - 1) { p.seg++; p.d = 0; p.dwell = 0.16; p.el.style.opacity = 0; keep.push(p); continue; }
        if (p.bounce && !p.back) { p.back = true; p.d = 0; if (p.hold) { p.dwell = p.hold; p.el.classList.add('pkt--held'); } else p.el.classList.add('pkt--back'); keep.push(p); continue; }
        if (p.back && p.seg > 0) { p.seg--; p.d = 0; p.dwell = 0.16; p.el.style.opacity = 0; keep.push(p); continue; }
        this.burst(end.x, end.y, 'ok'); p.el.remove(); continue;
      }
      const pt = pointAtLen(l.pts, len, p.back ? b - p.d : a + p.d);
      p.el.setAttribute('transform', `translate(${r2(pt.x)} ${r2(pt.y)})`);
      keep.push(p);
    }
    this.packets = keep;
  }

  /* ── looks: live parts ── */
  ping(id, kind, failed) {
    const e = id && this.ents.get(id);
    if (e?.look && LOOKS[e.look.name].ping) LOOKS[e.look.name].ping(e.look.s, kind, failed);
  }
  stepLooks(dt) {
    if (this.reduced) return;
    for (const e of this.ents.values()) {
      if (!e.liveEls || !e.look) continue;
      const L = LOOKS[e.look.name], dirty = L.tick(e.look.s, dt, e.cur);
      if (!dirty) continue;
      const built = lookCache.get(lookKey(e.look.name, e.cur));
      if (!built) continue;
      for (const l of built.layers) if (typeof l !== 'string' && dirty[l.live] && e.liveEls[l.live]) e.liveEls[l.live].innerHTML = themed(l.draw(e.look.s, e.cur));
    }
  }

  /* ── frame loop ── */
  tick(t) {
    const dt = Math.min(0.05, (t - this.last) / 1000); this.last = t;
    if (this.anim) {
      const c = this.anim.cam, k = EASE.inOut(clamp01((t - this.anim.start - c.delay) / c.dur));
      if (k < 1) this.setCam({ x: lerp(c.from.x, c.to.x, k), y: lerp(c.from.y, c.to.y, k), w: lerp(c.from.w, c.to.w, k), h: lerp(c.from.h, c.to.h, k) }, true);
      else if (!c.done) { c.done = true; this.setCam(c.to); } // the move is over: commit it to the viewBox once
      let moved = false;
      for (const [id, e] of [...this.ents]) {
        const tw = e.tween; if (!tw) continue;
        const raw = (t - tw.start - tw.delay) / tw.dur;
        if (raw < 0 && !tw.started) continue;
        tw.started = true;
        const p = clamp01(raw), s = tw.ease(p), cur = tw.remove || p >= 0.5 ? { ...tw.to } : { ...tw.from };
        if (!tw.remove && p < 0.5) cur.cpu = tw.from.cpu;
        const look = tw.look ?? (tw.look = !!(lookOf(tw.to) || lookOf(tw.from)));
        for (const key in tw.to) {
          const a = tw.from[key], b = tw.to[key];
          if (typeof a !== 'number' || typeof b !== 'number' || (key === 'cpu' && (a < 0 || b < 0))) continue;
          if (look && LOOK_SIZE.has(key)) continue; // a look is built per size: a fractional size per frame would rebuild it every frame
          cur[key] = lerp(a, b, key === 'lift' && tw.liftEase ? tw.liftEase(p) : (key === 'count' || key === 'n') && tw.countEase ? tw.countEase(p) : s);
        }
        const out = 1 - clamp01(p / 0.42), inn = clamp01((p - 0.55) / 0.4);
        if (tw.tagSwap) cur.tagFade = p < 0.5 ? out : inn;
        if (tw.labelSwap) cur.labelFade = p < 0.5 ? out : inn;
        if (tw.card && tw.card.swap) {
          const q = EASE.inOut(clamp01((p - 0.24) / 0.48));
          cur.boxW = lerp(tw.card.w0, tw.card.w1, q); cur.boxH = lerp(tw.card.h0, tw.card.h1, q);
          cur.fade = p < 0.5 ? 1 - clamp01(p / 0.24) : clamp01((p - 0.72) / 0.28);
        }
        e.cur = cur; this.renderEntity(e); moved = true;
        if (p >= 1) { if (tw.remove) this.removeEntity(id); else { e.cur = tw.to; e.tween = null; this.renderEntity(e); } }
      }
      for (const [id, l] of [...this.links]) {
        const tw = l.tween; if (!tw) continue;
        const p = clamp01((t - tw.start - tw.delay) / tw.dur);
        l[tw.key] = lerp(tw.from, tw.to, EASE.inOut(p));
        if (p >= 1) { if (tw.remove) { l.el.remove(); l.label.remove(); this.links.delete(id); } else l.tween = null; }
      }
      if (moved) this.sortDepth();
      this.updateLinks();
      if (t >= this.anim.end) { const a = this.anim; this.anim = null; this.updateLinks(true); this.settle(a); }
    }
    if (this.blend && !this.anim) this.setCam(this.cam);
    if (!this.paused) { this.stepPackets(dt); if (!this.anim) this.stepLooks(dt); } // ambient motion waits out the transition: the eye follows the move, and each frame stays cheaper
  }
}
