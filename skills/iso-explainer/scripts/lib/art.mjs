// Artwork a course brings as SVG files: `"art": { "acme": "./art/acme.svg" }`, used by blocks as
// `"art": "acme"` and painted on the block's front face. The file is untrusted input (a logo from the
// web, a tracing from an image-to-SVG model), so it is rebuilt from an allow-list: only shapes,
// gradients, clips and text survive, ids are namespaced per art, hrefs may only point inside the
// art, and colours are upper-cased so the dark theme (which remaps lowercase hex) keeps brand colours.
import fs from 'node:fs';
import path from 'node:path';

export const ART_NAME = /^[a-z][a-z0-9-]{1,30}$/;
export const ART_WARN_BYTES = 60 * 1024; // ponytail: byte budgets, not a path-complexity metric
export const ART_MAX_BYTES = 240 * 1024;

const TAGS = new Set(['svg', 'g', 'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon', 'defs',
  'lineargradient', 'radialgradient', 'stop', 'clippath', 'mask', 'use', 'symbol', 'text', 'tspan']);
const ATTRS = new Set(['d', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'fx', 'fy', 'width', 'height',
  'points', 'viewbox', 'transform', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
  'stroke-miterlimit', 'stroke-dasharray', 'stroke-dashoffset', 'fill-rule', 'clip-rule', 'opacity', 'fill-opacity',
  'stroke-opacity', 'stop-color', 'stop-opacity', 'offset', 'gradientunits', 'gradienttransform', 'spreadmethod',
  'clip-path', 'clippathunits', 'mask', 'maskunits', 'maskcontentunits', 'id', 'href', 'xlink:href', 'font-size',
  'font-family', 'font-weight', 'font-style', 'text-anchor', 'dominant-baseline', 'letter-spacing', 'display',
  'visibility', 'color', 'vector-effect', 'paint-order']);
const COLOR_ATTRS = new Set(['fill', 'stroke', 'stop-color', 'color']);
const ROOT_ONLY = new Set(['width', 'height', 'viewbox', 'x', 'y']); // the root's box becomes the placement box
const BAD_VALUE = /javascript:|vbscript:|data:|expression\s*\(|@import|[<>]/i;
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

const codePoint = (n) => (n <= 0x10ffff && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : '�'); // out of range: replacement char, not a throw
const decode = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, k) => (k[0] === '#'
  ? codePoint(k[1].toLowerCase() === 'x' ? parseInt(k.slice(2), 16) : Number(k.slice(1)))
  : ENT[k.toLowerCase()] ?? m));
const encode = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const TOKEN = /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<[?!][\s\S]*?>|<\/\s*([\w:-]+)\s*>|<([\w:-]+)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*(\/?)>|[^<]+/g;
const ATTR = /([^\s=/>]+)(?:\s*=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g;

// One attribute (or style declaration) → [name, value] to keep, or null to drop it.
function cleanAttr(name, raw, prefix) {
  const n = name.toLowerCase().replace(/^svg:/, '');
  if (!ATTRS.has(n)) return null;
  let v = decode(raw).trim();
  if (BAD_VALUE.test(v)) return null;
  if (n === 'id') return /^[\w.-]+$/.test(v) ? [n, prefix + v] : null;
  if (n === 'href' || n === 'xlink:href') return /^#[\w.-]+$/.test(v) ? ['href', `#${prefix}${v.slice(1)}`] : null;
  if (/url\(/i.test(v)) { // only references to ids inside this art
    if (/url\(\s*['"]?(?!#)/i.test(v)) return null;
    v = v.replace(/url\(\s*['"]?#([\w.-]+)['"]?\s*\)/g, (m, id) => `url(#${prefix}${id})`);
  }
  if (COLOR_ATTRS.has(n)) v = v.replace(/#[0-9a-f]{3,8}\b/gi, (h) => h.toUpperCase());
  return [n === 'viewbox' ? 'viewBox' : name.replace(/^svg:/i, ''), v];
}

// `<style>` rules with plain class selectors (what Illustrator and Inkscape export) → class → declarations.
function classRules(source) {
  const rules = {};
  for (const [, css] of source.matchAll(/<style[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
    for (const [, sel, decls] of css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!\[CDATA\[|\]\]>/g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      for (const one of sel.split(',').map((x) => x.trim())) if (/^\.[\w-]+$/.test(one)) rules[one.slice(1)] = `${rules[one.slice(1)] || ''};${decls}`;
    }
  }
  return rules;
}

const applyDecls = (out, css, prefix) => {
  for (const decl of decode(css).split(';')) {
    const i = decl.indexOf(':');
    const kept = i > 0 && cleanAttr(decl.slice(0, i).trim(), decl.slice(i + 1).replace(/!important/i, ''), prefix);
    if (kept && kept[0] !== 'id' && kept[0] !== 'href') out.set(kept[0], kept[1]);
  }
};

// Parses the attribute list of one tag. CSS precedence: attributes < class rules < style="".
function cleanAttrs(src, prefix, rules = {}) {
  const out = new Map();
  let cls = '', style = '';
  for (const [, name, q] of src.matchAll(ATTR)) {
    const raw = q == null ? '' : /^["']/.test(q) ? q.slice(1, -1) : q, n = name.toLowerCase();
    if (n === 'style') { style = raw; continue; }
    if (n === 'class') { cls = raw; continue; }
    const kept = cleanAttr(name, raw, prefix);
    if (kept) out.set(kept[0], kept[1]);
  }
  for (const c of cls.split(/\s+/)) if (rules[c]) applyDecls(out, rules[c], prefix);
  applyDecls(out, style, prefix);
  return out;
}

const viewBoxOf = (attrs) => {
  const vb = (attrs.get('viewBox') || '').split(/[\s,]+/).filter(Boolean).map(Number);
  if (vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0) return vb;
  const w = parseFloat(attrs.get('width')), h = parseFloat(attrs.get('height'));
  return w > 0 && h > 0 ? [0, 0, w, h] : null;
};
const attrString = (attrs, skip = new Set()) => [...attrs].filter(([k]) => !skip.has(k.toLowerCase())).map(([k, v]) => ` ${k}="${encode(v)}"`).join('');

// Rebuilds an SVG document from the allow-list. Returns { vb, svg, dropped } (svg = the root's content,
// wrapped in a <g> carrying the root's presentation attributes) or { error }.
export function sanitizeSvg(source, prefix) {
  const body = String(source).replace(/^﻿/, '');
  const rules = classRules(body.replace(/<!--[\s\S]*?-->/g, '')); // a comment may mention "<style>"
  const stack = []; // per open element: its output name (kept) or false (subtree skipped)
  const dropped = new Set();
  let out = '', root = null, closed = false;
  for (const m of body.matchAll(TOKEN)) {
    if (closed) break;
    const [tok, closeName, openName, attrSrc, selfClose] = m;
    const skipping = stack.includes(false);
    if (closeName) {
      const kept = stack.pop();
      if (!stack.length) { closed = !!root; continue; }
      if (kept && !skipping) out += `</${kept}>`;
      continue;
    }
    if (openName) {
      const tag = openName.toLowerCase().replace(/^svg:/, ''), name = openName.replace(/^svg:/i, '');
      if (!root) {
        if (tag !== 'svg') return { error: 'the file must have an <svg> root element' };
        root = cleanAttrs(attrSrc, prefix, rules);
        if (selfClose) closed = true; else stack.push('svg');
        continue;
      }
      const keep = !skipping && TAGS.has(tag);
      if (!keep && !skipping && tag !== 'style' && tag !== 'title' && tag !== 'desc' && tag !== 'metadata') dropped.add(`<${tag}>`);
      if (keep) out += `<${name}${attrString(cleanAttrs(attrSrc, prefix, rules))}${selfClose ? '/' : ''}>`;
      if (!selfClose) stack.push(keep && name);
      continue;
    }
    if (tok.startsWith('<!--') || tok.startsWith('<?') || (tok.startsWith('<!') && !tok.startsWith('<![CDATA['))) continue;
    if (!skipping && root && stack.length) out += encode(decode(tok.replace(/^<!\[CDATA\[|\]\]>$/g, '')));
  }
  if (!root) return { error: 'no <svg> element found' };
  if (!closed) return { error: 'the <svg> element is not closed (truncated file?)' };
  const vb = viewBoxOf(root);
  if (!vb) return { error: 'the <svg> root needs a viewBox (or numeric width and height)' };
  const wrap = attrString(root, new Set([...ROOT_ONLY, 'id']));
  return { vb, svg: `<g${wrap}>${out.replace(/>\s+</g, '><').trim()}</g>`, dropped: [...dropped] };
}

// Loads the course's art map. Paths are relative to the course file. Never throws.
export function loadArt(map, baseDir) {
  const errors = [], warnings = [], art = {};
  if (map == null) return { errors, warnings, art };
  if (typeof map !== 'object' || Array.isArray(map)) return { errors: ['art: must be an object { "name": "./art/file.svg" }'], warnings, art };
  for (const [name, file] of Object.entries(map)) {
    const P = `art.${name}`;
    if (!ART_NAME.test(name)) { errors.push(`${P}: name must be lowercase letters, digits or "-" (2–31 chars)`); continue; }
    if (typeof file !== 'string' || !/\.svg$/i.test(file)) { errors.push(`${P}: must be the path of an .svg file (convert PNG/JPG first: references/looks.md, "Art from an image")`); continue; }
    const abs = path.resolve(baseDir, file);
    if (!fs.existsSync(abs)) { errors.push(`${P}: file not found: ${file} (paths are relative to the course file)`); continue; }
    const r = sanitizeSvg(fs.readFileSync(abs, 'utf8'), `art-${name}-`);
    if (r.error) { errors.push(`${P}: ${r.error}`); continue; }
    const bytes = Buffer.byteLength(r.svg);
    if (bytes > ART_MAX_BYTES) { errors.push(`${P}: ${(bytes / 1024).toFixed(0)} KB after cleaning — keep art under ${ART_MAX_BYTES / 1024} KB (simplify it, e.g. \`npx svgo --multipass\`, or trace with fewer details)`); continue; }
    if (bytes > ART_WARN_BYTES) warnings.push(`${P}: ${(bytes / 1024).toFixed(0)} KB after cleaning — heavy for a face a few dozen pixels wide; simplify it (e.g. \`npx svgo --multipass\`)`);
    if (r.dropped.length) warnings.push(`${P}: removed ${r.dropped.join(', ')} (only shapes, gradients, clips and text are kept)`);
    if (!/<(path|rect|circle|ellipse|line|polyline|polygon|text|use)\b/.test(r.svg)) { errors.push(`${P}: nothing drawable left after cleaning`); continue; }
    art[name] = { vb: r.vb, svg: r.svg };
  }
  return { errors, warnings, art };
}
