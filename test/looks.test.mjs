import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { iso as kitIso } from '../skills/iso-explainer/assets/runtime/kit.js';
import { lookP, toWorld } from '../skills/iso-explainer/assets/runtime/looks-core.js';
import { LOOKS, lookOf } from '../skills/iso-explainer/assets/runtime/looks.js';

const PKG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'iso-explainer.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-looks-'));
// The engine's projection (engine.js): 2:1 dimetric, grid units, z in px.
const engineIso = (x, y, z = 0) => [14 * (x + y), 7 * (x - y) - z];
const PAL = { top: ['#fee6cc', '#fcd4ad'], side: ['#f9c697', '#f3b47f'] };

test('the kit camera used by looks lands exactly on the engine projection', () => {
  const P = lookP([0, 0]);
  for (const [dx, dy, h] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [2.5, -1.5, 46], [-3, 4, 12]]) {
    const [kx, ky] = kitIso(toWorld(dx, dy, h), P), [ex, ey] = engineIso(dx, dy, h);
    assert.ok(Math.abs(kx - ex) < 1e-6 && Math.abs(ky - ey) < 1e-6, `(${dx},${dy},${h}) → kit [${kx},${ky}] vs engine [${ex},${ey}]`);
  }
});

for (const [name, L] of Object.entries(LOOKS)) {
  test(`look "${name}" draws finite SVG at every size and through its motion`, () => {
    for (const s of [3, 4, 6]) {
      const e = { type: 'block', s, x: 0, y: 0, color: 'orange', cpu: 0.7, r: s / 2, items: 4 };
      const built = L.build(e, lookP([0, 0]), PAL), st = L.state();
      assert.ok(built.env.top > 0 && built.layers.length > 1);
      for (let i = 0; i < 40; i++) { if (i % 6 === 0) L.ping?.(st, 'req', i % 12 === 0); L.tick?.(st, 0.05, e); }
      const svg = built.layers.map((l) => (typeof l === 'string' ? l : l.draw(st, e))).join('');
      assert.doesNotMatch(svg, /NaN|undefined|Infinity/);
      assert.ok((svg.match(/<path/g) || []).length >= 30, 'a look is a detailed object, not a few slabs');
    }
  });
}

test('lookOf: explicit look, glyph inference, db default, and the box opt-out', () => {
  assert.equal(lookOf({ type: 'block', glyph: 'shield' }), 'gateway');
  assert.equal(lookOf({ type: 'block', glyph: 'zap' }), null);
  assert.equal(lookOf({ type: 'block', glyph: 'shield', look: 'box' }), null);
  assert.equal(lookOf({ type: 'db' }), 'database');
  assert.equal(lookOf({ type: 'device', look: 'server' }), null);
});

test('validate rejects an unknown look with the list of valid ones', () => {
  const bad = path.join(tmp, 'bad-look.json');
  fs.writeFileSync(bad, JSON.stringify({
    meta: { id: 't', title: 'T' }, modules: [{ id: 'm', title: 'M', lessons: ['l'] }],
    lessons: [{ id: 'l', title: 'L', steps: [{ title: 'S', body: 'b', scene: { entities: { a: { type: 'block', x: 0, y: 0, look: 'spaceship' } } } }] }],
  }));
  let out = '';
  try { execFileSync(process.execPath, [CLI, 'validate', bad], { stdio: 'pipe' }); } catch (e) { out = String(e.stderr) + String(e.stdout); assert.equal(e.status, 1); }
  assert.match(out, /unknown look "spaceship".*gateway/);
});

test('build keeps "<!--" and "</script" in course text from breaking the page', () => {
  const src = path.join(PKG, 'skills', 'iso-explainer', 'assets', 'templates', 'starter.course.json');
  const c = JSON.parse(fs.readFileSync(src, 'utf8'));
  c.lessons[0].steps[0].body = ['a <!-- b <script>x</script> c'];
  const file = path.join(tmp, 'comment.json'), out = path.join(tmp, 'comment.html');
  fs.writeFileSync(file, JSON.stringify(c));
  execFileSync(process.execPath, [CLI, 'build', file, '-o', out], { stdio: 'pipe' });
  const html = fs.readFileSync(out, 'utf8');
  const scripts = html.match(/<script>[\s\S]*?<\/script>/g);
  assert.ok(scripts.every((s) => !s.slice(8, -9).includes('<!--') && !s.slice(8, -9).includes('</script')));
});

test('glyphs of code layers pick the new looks', () => {
  assert.equal(lookOf({ type: 'block', glyph: 'code' }), 'controller');
  assert.equal(lookOf({ type: 'block', glyph: 'workflow' }), 'service');
  assert.equal(lookOf({ type: 'block', glyph: 'folder' }), 'repository');
  assert.equal(lookOf({ type: 'block', glyph: 'key-round' }), 'gateway', 'existing mappings keep priority');
});

// ── looks written for one course ──
const STARTER = path.join(PKG, 'skills', 'iso-explainer', 'assets', 'templates', 'starter.course.json');
const EXAMPLE_LOOK = path.join(PKG, 'skills', 'iso-explainer', 'examples', 'looks', 'impressora.mjs');
function customCourse(name, lookSource) {
  const dir = fs.mkdtempSync(path.join(tmp, 'custom-'));
  fs.writeFileSync(path.join(dir, 'look.mjs'), lookSource);
  const c = JSON.parse(fs.readFileSync(STARTER, 'utf8'));
  c.looks = ['./look.mjs'];
  c.lessons[0].defs.entities.app.look = name;
  fs.writeFileSync(path.join(dir, 'course.json'), JSON.stringify(c));
  return path.join(dir, 'course.json');
}
const runCli = (...a) => { try { return { status: 0, out: execFileSync(process.execPath, [CLI, ...a], { encoding: 'utf8', stdio: 'pipe' }) }; } catch (e) { return { status: e.status, out: String(e.stdout) + String(e.stderr) }; } };

test('a course look is test-drawn by validate and inlined by build', () => {
  const file = customCourse('impressora', fs.readFileSync(EXAMPLE_LOOK, 'utf8'));
  assert.equal(runCli('validate', file).status, 0);
  const out = path.join(path.dirname(file), 'out.html');
  assert.equal(runCli('build', file, '-o', out).status, 0);
  const html = fs.readFileSync(out, 'utf8');
  assert.match(html, /__custom_0 = \(\(\) => \{/);
  assert.doesNotMatch(html, /"looks":\["\.\/look\.mjs"\]/, 'the file list is not shipped as data');
});

const BROKEN = [
  ['imports', `import x from './x.js';\nexport default () => ({ looks: {} });`, /no imports/],
  ['no looks', 'export default () => ({ looks: {} });', /at least one look/],
  ['a built-in name', `export default ({ core }) => ({ looks: { gateway: { build: () => ({}) } } });`, /"gateway" already exists/],
  ['a throwing build', `export default () => ({ looks: { quebra: { build() { throw new Error('boom'); }, state: () => ({}) } } });`, /looks\.quebra: threw while drawing: boom/],
  ['NaN geometry', `export default ({ kit, core }) => ({ looks: { torto: { build(e, P, pal) { const r = core.rig(e, P, pal); return { env: core.env(r.hx, r.hy, 10), layers: [r.base, '<path d="MNaN"/>'] }; }, state: () => ({}) } } });`, /draws NaN/],
  ['script in the SVG', `export default ({ kit, core }) => ({ looks: { mau: { build(e, P, pal) { const r = core.rig(e, P, pal); return { env: core.env(r.hx, r.hy, 10), layers: [r.base, '<g onclick="x()"/>'] }; }, state: () => ({}) } } });`, /event handlers/],
];
for (const [what, src, msg] of BROKEN) {
  test(`validate rejects a course look with ${what}`, () => {
    const name = (src.match(/looks: \{ (\w+):/) || [, 'impressora'])[1];
    const r = runCli('validate', customCourse(name, src));
    assert.equal(r.status, 1, r.out);
    assert.match(r.out, msg);
  });
}
