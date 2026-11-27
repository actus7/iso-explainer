// Looks written by the agent (or a person) for one course: `"looks": ["./looks/printer.mjs"]`.
// A look file has no imports. It default-exports a function that receives the drawing toolkit and
// returns the looks it defines (and optionally glyph → look mappings):
//   export default ({ kit, core }) => ({ looks: { printer: { build, state, ping, tick } }, glyphs: { printer: 'printer' } });
// Here each look is loaded, checked and test-drawn in Node, so a broken look fails `validate`
// with a JSON path instead of breaking the page. build.mjs inlines the same source into the HTML.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import * as kit from '../../assets/runtime/kit.js';
import * as core from '../../assets/runtime/looks-core.js';
import { LOOKS } from '../../assets/runtime/looks.js';

const NAME = /^[a-z][a-z0-9-]{1,30}$/;
const PAL = { top: ['#dbe8f7', '#c9dcf2'], side: ['#b5cdea', '#a3c0e3'] };
const UNSAFE = /<script|\son[a-z]+\s*=|javascript:|<foreignObject|<iframe/i;

// Draws a look the way the engine does (three sizes, a few pings and frames) and returns problems.
function testDraw(L) {
  for (const s of [3, 4, 6]) {
    const e = { type: 'block', s, x: 0, y: 0, color: 'blue', cpu: 0.6, items: 4, label: ['X'] };
    const built = L.build(e, core.lookP([0, 0]), PAL);
    if (!built || !Array.isArray(built.layers) || !built.env) return 'build() must return { env, layers }';
    if (!(built.env.top > 0) || !(built.env.hx > 0) || !(built.env.hy > 0)) return 'env needs positive hx, hy and top (use core.env)';
    const st = L.state ? L.state() : {};
    for (let i = 0; i < 24; i++) { if (i % 6 === 0) L.ping?.(st, 'req', i % 12 === 0); L.tick?.(st, 0.05, e); }
    for (const [i, l] of built.layers.entries()) {
      const svg = typeof l === 'string' ? l : l && typeof l.draw === 'function' && typeof l.live === 'string' ? l.draw(st, e) : null;
      if (typeof svg !== 'string') return `layers[${i}] must be an SVG string or { live, draw(state, entity) }`;
      if (/NaN|undefined|Infinity/.test(svg)) return `layers[${i}] draws NaN/undefined at size ${s} (check the maths)`;
      if (UNSAFE.test(svg)) return `layers[${i}] contains script, event handlers or embedded documents — a look is plain SVG shapes`;
    }
  }
  return null;
}

export async function loadCustomLooks(files, baseDir) {
  const errors = [], looks = {}, glyphs = {}, sources = [];
  if (files == null) return { errors, looks, glyphs, sources };
  if (!Array.isArray(files)) return { errors: ['looks: must be an array of .mjs file paths'], looks, glyphs, sources };
  for (const [i, f] of files.entries()) {
    const P = `looks[${i}]`;
    if (typeof f !== 'string' || !/\.m?js$/.test(f)) { errors.push(`${P}: must be the path of a .mjs file`); continue; }
    const abs = path.resolve(baseDir, f);
    if (!fs.existsSync(abs)) { errors.push(`${P}: file not found: ${f} (paths are relative to the course file)`); continue; }
    const source = fs.readFileSync(abs, 'utf8');
    if (/^\s*import[\s{*]/m.test(source) || /\brequire\s*\(|\bimport\s*\(/.test(source)) { errors.push(`${P}: no imports — the toolkit arrives as the argument ({ kit, core })`); continue; }
    if (/^\s*export\s+(?!default\b)/m.test(source) || (source.match(/^\s*export\s+default\b/gm) || []).length !== 1) { errors.push(`${P}: needs exactly one \`export default ({ kit, core }) => ({ looks: { … } })\` and no other exports`); continue; }
    let out;
    try {
      const mod = await import(`${pathToFileURL(abs).href}?v=${fs.statSync(abs).mtimeMs}`);
      if (typeof mod.default !== 'function') throw new Error('the default export must be a function ({ kit, core }) => ({ looks })');
      out = mod.default({ kit, core });
    } catch (e) { errors.push(`${P}: ${e.message}`); continue; }
    if (!out || typeof out.looks !== 'object' || !Object.keys(out.looks).length) { errors.push(`${P}: must return { looks: { name: look } } with at least one look`); continue; }
    let ok = true;
    for (const [name, L] of Object.entries(out.looks)) {
      const LP = `${P}.looks.${name}`;
      if (!NAME.test(name)) { errors.push(`${LP}: name must be lowercase letters, digits or "-" (2–31 chars)`); ok = false; continue; }
      if (LOOKS[name] || name === 'box' || looks[name]) { errors.push(`${LP}: "${name}" already exists — pick another name`); ok = false; continue; }
      if (!L || typeof L.build !== 'function') { errors.push(`${LP}: needs build(e, P, pal)`); ok = false; continue; }
      for (const k of ['state', 'ping', 'tick']) if (L[k] != null && typeof L[k] !== 'function') { errors.push(`${LP}: ${k} must be a function`); ok = false; }
      let problem;
      try { problem = testDraw(L); } catch (e) { problem = `threw while drawing: ${e.message}`; }
      if (problem) { errors.push(`${LP}: ${problem}`); ok = false; continue; }
      looks[name] = L;
    }
    for (const [g, name] of Object.entries(out.glyphs || {})) {
      if (!looks[name] && !LOOKS[name]) { errors.push(`${P}.glyphs.${g}: unknown look "${name}"`); ok = false; } else glyphs[g] = name;
    }
    if (ok) sources.push({ file: f, source });
  }
  return { errors, looks, glyphs, sources };
}
