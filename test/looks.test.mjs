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
