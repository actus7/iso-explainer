// iso-explainer · looks-core.js
// "Looks": each block can be drawn as a small physical object whose working IS what the
// component does (a boom gate for a gateway, a conveyor for a queue…), in the anatomy style:
// many small precise solids, four-tone faces, painter's order, lines that end on something,
// exactly one lit part, calm motion driven by the scene (packets, cpu, failures).
// Geometry comes from the vendored anatomy kit (kit.js); colours are emitted as hex so the
// engine's dark-theme remap (themed) works unchanged.
import { cameraOf, depthOf, slabOf, insetPlan, planOutline, pathOf, corners, pointsAt } from './kit.js';

/* ── camera: kit projection that lands exactly on engine iso() ──
   engine: iso(x,y,z) = [14(x+y), 7(x−y) − z]   (grid units, z in px)
   kit:    azimuth 45°, elevation 30°, world y flipped, W world units per grid unit. */
export const W = 20;
const K = 14 / (Math.SQRT1_2 * W);
export const lookP = (origin = [0, 0]) => ({ origin, scale: K / Math.sqrt(1.6), azimuth: 45, elevation: 30 });
export const PX_PER_Z = cameraOf(lookP()).cosE * K; // screen px per world z unit
export const toWorld = (dx, dy, hpx = 0) => [dx * W, -dy * W, hpx / PX_PER_Z]; // engine grid offset → world

/* ── tones ── */
export const NEUTRAL = { top: '#fbf7f0', shade: ['#d6cabb', '#e1d7ca', '#ebe3d7', '#f3ede4'] };
export const LINE = { hi: ['#484139', 1], mid: ['#6f6559', 0.85], lo: ['#9a8f81', 0.8], faint: ['#c4b8a7', 0.65] };
export const toneOf = (pal) => (pal ? { top: pal.top[0], shade: [pal.side[1], pal.side[0], pal.top[1], pal.top[0]] } : NEUTRAL);
export const solidTone = (hex) => ({ top: hex, shade: [hex, hex, hex, hex] });

/* ── painters ── */
export function solid(p, tone = NEUTRAL, { line = 'hi', crease = 'faint', inner = '', flat = false } = {}) {
  const [lc, lw] = LINE[line], [cc, cw] = LINE[crease] || []; // crease "none" draws no inner lines
  let s = `<path d="${p.fill}" fill="${tone.shade[1]}"/>`;
  if (!flat) {
    p.shades.forEach((d, i) => { if (d) s += `<path d="${d}" fill="${tone.shade[i]}"/>`; });
    s += `<path d="${p.top}" fill="${tone.top}"/>`;
  }
  if (cc && p.crease) s += `<path d="${p.crease}" fill="none" stroke="${cc}" stroke-width="${cw}" stroke-linecap="round"/>`;
  if (cc && p.bevel) s += `<path d="${p.bevel}" fill="none" stroke="${cc}" stroke-width="${cw}" stroke-linecap="round"/>`;
  return `${s}${inner}<path d="${p.outline}" fill="none" stroke="${lc}" stroke-width="${lw}" stroke-linejoin="round" stroke-linecap="round"/>`;
}
export const line = (d, tone = 'mid', w) => (d ? `<path d="${d}" fill="none" stroke="${LINE[tone][0]}" stroke-width="${w ?? LINE[tone][1]}" stroke-linecap="round" stroke-linejoin="round"/>` : '');
export const fillPath = (d, fill, tone = 'hi') => `<path d="${d}" fill="${fill}" stroke="${LINE[tone][0]}" stroke-width="${LINE[tone][1]}" stroke-linejoin="round"/>`;
export const dots = (pts, r = 0.9, fill = LINE.hi[0]) => pts.map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${fill}"/>`).join('');
export const screw = (P, x, y, z) => { const [[sx, sy]] = pointsAt([[x, y, z]], P); return `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="1.25" fill="none" stroke="${LINE.lo[0]}" stroke-width=".55"/><circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r=".55" fill="${LINE.hi[0]}"/>`; };

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(...a) || 1; return mul(a, 1 / l); };
export function hull(pts) {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const c = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of s) { while (lo.length >= 2 && c(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (let i = s.length - 1; i >= 0; i--) { const p = s[i]; while (up.length >= 2 && c(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return [...lo.slice(0, -1), ...up.slice(0, -1)];
}
// A box along any direction: from a to b, `wide` across `side`, `thick` across the other normal.
// Used for parts that tilt or rotate (boom arms, levers, press rams).
export function beam(a, b, side, wide, thick, P, tone = NEUTRAL, { line: ln = 'hi' } = {}) {
  const d = norm(sub(b, a)), u = norm(side), n = norm(cross3(d, u));
  const C = [];
  for (const p of [a, b]) for (const su of [-1, 1]) for (const sn of [-1, 1]) C.push(add(add(p, mul(u, su * wide / 2)), mul(n, sn * thick / 2)));
  const idx = (pa, su, sn) => pa * 4 + (su > 0 ? 2 : 0) + (sn > 0 ? 1 : 0);
  const faces = [
    { n: mul(d, -1), q: [idx(0, -1, -1), idx(0, 1, -1), idx(0, 1, 1), idx(0, -1, 1)] },
    { n: d, q: [idx(1, -1, -1), idx(1, -1, 1), idx(1, 1, 1), idx(1, 1, -1)] },
    { n: u, q: [idx(0, 1, -1), idx(1, 1, -1), idx(1, 1, 1), idx(0, 1, 1)] },
    { n: mul(u, -1), q: [idx(0, -1, -1), idx(0, -1, 1), idx(1, -1, 1), idx(1, -1, -1)] },
    { n, q: [idx(0, -1, 1), idx(0, 1, 1), idx(1, 1, 1), idx(1, -1, 1)] },
    { n: mul(n, -1), q: [idx(0, -1, -1), idx(1, -1, -1), idx(1, 1, -1), idx(0, 1, -1)] },
  ];
  const S = pointsAt(C, P), { sinA, cosA } = cameraOf(P);
  let out = '';
  for (const f of faces) {
    if (depthOf(f.n, P) <= 1e-6) continue;
    const up = f.n[2] > 0.7, lit = (f.n[0] * -sinA + -f.n[1] * cosA + 1) / 2; // y is flipped in the plan light
    const fill = up ? tone.top : tone.shade[Math.min(3, Math.max(0, Math.floor(lit * 4)))];
    out += `<path d="${pathOf(f.q.map((i) => S[i]), true)}" fill="${fill}" stroke="${LINE.faint[0]}" stroke-width=".5" stroke-linejoin="round"/>`;
  }
  return out + `<path d="${pathOf(hull(S), true)}" fill="none" stroke="${LINE[ln][0]}" stroke-width="${LINE[ln][1]}" stroke-linejoin="round"/>`;
}

/* ── shared parts ── */
// The plinth: the entity's colour, a groove, corner screws. Every look stands on one.
export function plinth(P, hx, hy, z, tone) {
  const plan = { x: -hx, y: -hy, w: hx * 2, d: hy * 2, r: Math.min(9, hx * 0.22) };
  const s = slabOf(plan, 0, z, P, 8, 1.2);
  let out = solid(s, tone, { crease: 'lo' }) + line(planOutline(insetPlan(plan, 4.5), z, P), 'lo', 0.7);
  for (const [x, y] of corners(plan, 7.5)) out += screw(P, x, y, z);
  return out;
}
export const env = (hx, hy, top) => ({ hx, hy, top }); // envelope: half sizes + top z (world units)


// The usual start of a look: half sizes, a scale u (the catalogue is drawn for a ±40 footprint),
// the plinth top z0, point/plan helpers, and the plinth itself.
export function rig(e, P, pal, plinthZ = 6) {
  const d = e.d ?? e.s ?? (e.r ?? 2) * 2, w = e.w ?? e.s ?? (e.r ?? 2) * 2;
  const hx = (d * W) / 2, hy = (w * W) / 2, u = Math.min(hx, hy) / 40, z0 = plinthZ * u;
  return {
    hx, hy, u, z0,
    at: (x, y, z) => [x * u, y * u, z0 + z * u],
    pl: (x, y, w2, d2, r = 1) => ({ x: x * u, y: y * u, w: w2 * u, d: d2 * u, r: r * u }),
    base: plinth(P, hx, hy, z0, toneOf(pal)),
  };
}
// Polygons drawn in a vertical plane: y = const (the front-left face) or x = const (the front-right face).
// pts are [a, z] pairs: a runs along x (for planeY) or y (for planeX).
export const planeY = (y, pts, P, closed = true) => pathOf(pointsAt(pts.map(([x, z]) => [x, y, z]), P), closed);
export const planeX = (x, pts, P, closed = true) => pathOf(pointsAt(pts.map(([y, z]) => [x, y, z]), P), closed);
// A spur gear outline (2D, around [ca, cz]) with `teeth`, turned by `rot` radians.
export function gear(ca, cz, r, teeth, rot = 0) {
  const pts = [], n = teeth * 4;
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * Math.PI * 2, rr = (i % 4 < 2 ? r : r * 0.8);
    pts.push([ca + Math.cos(a) * rr, cz + Math.sin(a) * rr]);
  }
  return pts;
}
export const circle2 = (ca, cz, r, steps = 24) => Array.from({ length: steps }, (_, i) => [ca + Math.cos((i / steps) * Math.PI * 2) * r, cz + Math.sin((i / steps) * Math.PI * 2) * r]);

// A stroke in any colour (screens, hands), and a glass body (outline + faint fill).
// Colour rule (same as the stage): lowercase hex follows the theme; UPPERCASE hex never changes, so
// intrinsically dark materials (rubber, chip packages, openings, screens) stay dark in the dark theme.
export const stroke = (d, color, w = 1) => (d ? `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>` : '');
export const glass = (p) => `<path d="${p.fill}" fill="#ffffff" opacity=".28"/>` + line(p.crease, 'faint') + line(p.outline, 'hi');

/* Dark theme: every lowercase hex in generated SVG is remapped in HSL.
   - near-neutral warm colours invert lightness (paper → charcoal, ink → cream)
   - light pastels become deep, low-saturation tones
   - mid tones stay, dark tones become light.
   UPPERCASE hex is never remapped (use it for colours that must stay fixed). */
const hexToHsl = (hex) => {
  const n = parseInt(hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), c = max - min, l = (max + min) / 2;
  let h = 0;
  if (c) {
    h = max === r ? ((g - b) / c) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
    h *= 60; if (h < 0) h += 360;
  }
  const s = c ? c / (1 - Math.abs(2 * l - 1)) : 0;
  return { h, s, l, c };
};
const hslToHex = (h, s, l) => {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  const t = (v) => Math.round(Math.max(0, Math.min(1, v + m)) * 255).toString(16).padStart(2, '0');
  return `#${t(r)}${t(g)}${t(b)}`;
};
const darkCache = new Map();
export function darkHex(hex) {
  if (darkCache.has(hex)) return darkCache.get(hex);
  const { h, s, l, c } = hexToHsl(hex);
  let out;
  if (c < 0.05 || (c < 0.14 && h >= 10 && h <= 64)) {
    const L = l >= 0.88 ? 0.11 + (l - 0.9) * 0.9 : 1 - l;
    out = hslToHex(c < 0.02 ? 34 : h, 0.12, Math.max(0.06, Math.min(0.93, L)));
  } else if (l >= 0.66) out = hslToHex(h, Math.min(s, 0.5) * 0.62, 0.17 + (l - 0.66) * 0.55);
  else if (l >= 0.36) out = hex;
  else out = hslToHex(h, Math.min(s, 0.6), 0.8);
  darkCache.set(hex, out);
  return out;
}
