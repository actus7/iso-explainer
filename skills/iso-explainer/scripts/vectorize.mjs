#!/usr/bin/env node
// PNG/JPG/WebP → SVG for course art, trying each method in turn until one works:
//   1. an OpenAI-compatible endpoint serving a vision → SVG model (Unlimited-SVG behind vLLM), when
//      ISX_VECTORIZE_URL is set (…/v1/chat/completions; ISX_VECTORIZE_MODEL, ISX_VECTORIZE_KEY optional).
//      Temperature 0.2: logos and flat art want the faithful trace, not variations.
//   2. vtracer on the PATH (colour tracing, good for logos).
//   3. potrace on the PATH (black and white; a PNG/JPG is converted with ImageMagick `magick` first).
//   4. none: exit 2 with what to install or set.
// The result always goes through the art sanitizer (lib/art.mjs) before it is written, exactly as the build
// would clean it, so what lands on disk is what will be drawn.
//   node scripts/vectorize.mjs logo.png [-o art/logo.svg]       ISX_VECTORIZE=url|vtracer|potrace forces one
// Exit: 0 written · 1 the method ran but produced no usable SVG · 2 no method available / bad arguments.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { sanitizeSvg } from './lib/art.mjs';

const MIME = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };
const has = (cmd) => spawnSync(cmd, ['--version'], { stdio: 'ignore' }).status === 0
  || spawnSync(cmd, ['-v'], { stdio: 'ignore' }).status === 0;
const run = (cmd, args) => spawnSync(cmd, args, { encoding: 'utf8', timeout: 120000 });

async function viaUrl(input) {
  const url = process.env.ISX_VECTORIZE_URL;
  const data = fs.readFileSync(input).toString('base64'), mime = MIME[path.extname(input).toLowerCase()];
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(process.env.ISX_VECTORIZE_KEY ? { authorization: `Bearer ${process.env.ISX_VECTORIZE_KEY}` } : {}) },
    body: JSON.stringify({
      model: process.env.ISX_VECTORIZE_MODEL || 'Unlimited-SVG', temperature: 0.2, max_tokens: 16384,
      messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url: `data:${mime};base64,${data}` } }, { type: 'text', text: 'SVG:' }] }],
    }),
    signal: AbortSignal.timeout(300000),
  });
  if (!res.ok) throw new Error(`${url} answered ${res.status}`);
  const j = await res.json(), text = j.choices?.[0]?.message?.content ?? '';
  const m = /<svg[\s\S]*<\/svg>/i.exec(typeof text === 'string' ? text : JSON.stringify(text));
  if (!m) throw new Error('the model answered without an <svg>');
  return m[0];
}

// A scratch folder for the tracers' intermediate files, removed whatever happens.
function scratch(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-vec-'));
  try { return fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

const viaVtracer = (input) => scratch((dir) => {
  const out = path.join(dir, 'o.svg');
  const r = run('vtracer', ['--input', input, '--output', out, '--colormode', 'color', '--mode', 'spline', '--filter_speckle', '4']);
  if (r.status !== 0 || !fs.existsSync(out)) throw new Error(`vtracer failed: ${(r.stderr || r.stdout || '').trim().slice(0, 200)}`);
  return fs.readFileSync(out, 'utf8');
});

const viaPotrace = (input) => scratch((dir) => {
  const pbm = path.join(dir, 'i.pbm'), out = path.join(dir, 'o.svg');
  const c = run('magick', [input, '-flatten', '-threshold', '50%', pbm]);
  if (c.status !== 0) throw new Error('ImageMagick (magick) could not convert the image for potrace');
  const r = run('potrace', ['-s', '-o', out, pbm]);
  if (r.status !== 0 || !fs.existsSync(out)) throw new Error(`potrace failed: ${(r.stderr || '').trim().slice(0, 200)}`);
  return fs.readFileSync(out, 'utf8');
});

const METHODS = [
  ['url', () => !!process.env.ISX_VECTORIZE_URL, viaUrl],
  ['vtracer', () => has('vtracer'), viaVtracer],
  ['potrace', () => has('potrace') && has('magick'), viaPotrace],
];

// Returns { file, method, dropped, tried } or { error, tried }.
export async function vectorize(input, output) {
  if (!MIME[path.extname(input).toLowerCase()]) return { error: `not a PNG, JPG or WebP: ${input}`, tried: [] };
  if (!fs.existsSync(input)) return { error: `file not found: ${input}`, tried: [] };
  const force = process.env.ISX_VECTORIZE, tried = [];
  for (const [name, available, fn] of METHODS) {
    if (force && force !== name) continue;
    if (!available()) { tried.push(`${name}: not available`); continue; }
    try {
      const raw = await fn(input);
      const clean = sanitizeSvg(raw, '');
      if (clean.error) { tried.push(`${name}: ${clean.error}`); continue; }
      fs.mkdirSync(path.dirname(output), { recursive: true });
      fs.writeFileSync(output, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${clean.vb.join(' ')}">${clean.svg}</svg>\n`);
      return { file: output, method: name, dropped: clean.dropped, tried };
    } catch (e) { tried.push(`${name}: ${e.message}`); }
  }
  return {
    error: 'no vectorizer worked. Set ISX_VECTORIZE_URL to an OpenAI-compatible endpoint serving Unlimited-SVG, or install vtracer (cargo install vtracer --version 0.6.4: the 1.x crate ships no command) or potrace + ImageMagick, or draw/export the logo as SVG (references/looks.md)',
    tried,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), input = args.find((a, i) => !a.startsWith('-') && args[i - 1] !== '-o');
  if (!input) { console.error('usage: node scripts/vectorize.mjs <image.png|jpg|webp> [-o out.svg]'); process.exit(2); }
  const oi = args.indexOf('-o'), output = oi >= 0 ? args[oi + 1] : input.replace(/\.[^.]+$/, '.svg');
  const r = await vectorize(path.resolve(input), path.resolve(output));
  for (const t of r.tried) console.log(`  skip  ${t}`);
  if (r.error) { console.error(`✗ ${r.error}`); process.exit(r.tried.some((t) => !/not available/.test(t)) ? 1 : 2); }
  console.log(`✓ ${path.relative(process.cwd(), r.file)} · ${r.method}${r.dropped.length ? ` · removed ${r.dropped.join(', ')}` : ''}`);
}
