// make: the loop fixes presentation on its own and hands content back to the author, structured.
// These runs use --no-audit (no browser in the unit suite); scripts/browser-smoke.mjs runs make with the audit.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'iso-explainer.mjs');
const STARTER = path.join(PKG, 'skills', 'iso-explainer', 'assets', 'templates', 'starter.course.json');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-make-'));

function project(name, mutate) {
  const dir = path.join(tmp, name, '.iso-explainer', 'demo');
  fs.mkdirSync(dir, { recursive: true });
  const c = JSON.parse(fs.readFileSync(STARTER, 'utf8'));
  c.meta.id = 'demo';
  mutate(c, Array.isArray(c.lessons) ? c.lessons[0] : Object.values(c.lessons)[0]);
  const file = path.join(dir, 'course.json');
  fs.writeFileSync(file, JSON.stringify(c, null, 2));
  return { file, dir, root: path.join(tmp, name) };
}
const make = (p, ...a) => spawnSync(process.execPath, [CLI, 'make', p.file, '--no-audit', ...a], { cwd: p.root, encoding: 'utf8' });
const reportOf = (p) => JSON.parse(fs.readFileSync(path.join(p.dir, 'make-report.json'), 'utf8'));

test('make fixes overlaps, keeps the text, builds, and keeps a backup', () => {
  const p = project('fix', (c, L) => {
    const d = L.defs.entities;
    Object.assign(d.app, { x: 0, y: 0 }); Object.assign(d.llm, { x: 1, y: 1 }); Object.assign(d.catalog, { x: 2.5, y: -1.5 });
    L.steps[0].scene.entities.app = { use: 'app', label: 'Orchestrator of all tools' };
    L.steps[1].short = 'Tools come to the rescue';
  });
  const r = make(p);
  const rep = reportOf(p);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.equal(rep.status, 'ok');
  assert.ok(rep.fixes.some((f) => f.code === 'overlap' && /removed x\/y/.test(f.fix)));
  assert.ok(!rep.fixes.some((f) => f.code === 'label-long'), 'app wears a look: its name sits on a plate that fits it');
  assert.ok(rep.advice.some((a) => a.code === 'short-long'), 'text is the author\'s: a long short is advice, not rewritten');
  assert.ok(fs.existsSync(path.join(p.dir, 'index.html')));
  assert.ok(fs.existsSync(path.join(p.dir, 'course.before-make.json')));
  const after = JSON.parse(fs.readFileSync(p.file, 'utf8')), L = after.lessons[0] || Object.values(after.lessons)[0];
  assert.equal(L.steps[1].short, 'Tools come to the rescue');
  assert.equal(L.steps[0].scene.entities.app.label, 'Orchestrator of all tools');
  assert.equal(L.defs.entities.app.x, undefined);
  const again = spawnSync(process.execPath, [CLI, 'validate', p.file, '--json'], { encoding: 'utf8' });
  assert.ok(!JSON.parse(again.stdout).findings.some((f) => ['overlap', 'label-gap', 'label-long'].includes(f.code)));
});

test('make wraps a long name written on a plain block face, and still hands the plain cube back', () => {
  const p = project('wrap', (c, L) => {
    Object.assign(L.defs.entities.app, { glyph: 'zap' }); // no look for zap: the name is drawn on the face
    L.steps[0].scene.entities.app = { use: 'app', label: 'Orchestrator of all tools' };
  });
  make(p);
  const rep = reportOf(p);
  assert.ok(rep.fixes.some((f) => f.code === 'label-long'));
  assert.ok(rep.needsContent.some((n) => n.code === 'plain-cube'));
  const L = JSON.parse(fs.readFileSync(p.file, 'utf8')).lessons[0];
  const label = (L || {}).steps[0].scene.entities.app.label;
  assert.equal(label.length, 2);
  assert.equal(label.join(' '), 'Orchestrator of all tools', 'wrapped, not rewritten');
});

test('make hands content back: docs mode without inside is needs-content, with the ids and a hint', () => {
  const p = project('content', (c) => { c.meta.mode = 'docs'; });
  const r = make(p);
  const rep = reportOf(p);
  assert.equal(r.status, 1);
  assert.equal(rep.status, 'needs-content');
  const todo = rep.needsContent.find((n) => n.code === 'no-inside');
  assert.ok(todo && todo.ids.includes('app') && /inside/.test(todo.hint));
});

test('make decides git by policy instead of stopping to ask', () => {
  const p = project('git', () => {});
  spawnSync('git', ['init', '-q', p.root]);
  make(p);
  assert.equal(reportOf(p).git?.decision, 'ask');
  make(p, '--git', 'ignore');
  assert.equal(reportOf(p).git?.decision, 'ignore');
  assert.match(fs.readFileSync(path.join(p.root, '.gitignore'), 'utf8'), /^\.iso-explainer\/$/m);
});

test('make does not edit .mjs courses (code) and reports errors as needs-content', () => {
  const dir = path.join(tmp, 'mjs');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, 'course.mjs');
  fs.writeFileSync(file, `export default ${JSON.stringify({ meta: { title: 'x' }, lessons: [{ id: 'a', steps: [{ title: 't', short: 's', scene: { entities: { a: { type: 'nope', x: 0, y: 0 } } } }] }] })};\n`);
  const before = fs.readFileSync(file, 'utf8');
  const r = spawnSync(process.execPath, [CLI, 'make', file, '--no-audit'], { cwd: dir, encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.equal(fs.readFileSync(file, 'utf8'), before);
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'make-report.json'), 'utf8')).status, 'needs-content');
});

// Pinned layout, a label longer than the gap between its ends: make 1.9.0 tried four label positions that
// could never fit, then dropped the author's coordinates; the last unchecked change stayed in the course.
const pinnedTight = (c, L) => {
  const d = L.defs.entities;
  Object.assign(d.user, { x: -12, y: 0 }); Object.assign(d.app, { x: 0, y: 0 }); Object.assign(d.llm, { x: 0, y: -12 });
  Object.assign(d.catalog, { x: 7, y: 0 }); Object.assign(d.ship, { x: 0, y: 12 });
  L.defs.links.db.label = 'get_price(product_id)';
};

test('make opens room between pinned ends instead of dropping the author\'s layout', () => {
  const p = project('spread', pinnedTight);
  make(p);
  const rep = reportOf(p);
  const kept = rep.fixes.filter((f) => !f.reverted);
  assert.ok(kept.some((f) => /moved catalog/.test(f.fix)), JSON.stringify(rep.fixes));
  assert.ok(!rep.fixes.some((f) => /^labelAt/.test(f.fix)), 'the line is shorter than the label: no label positions are tried');
  const L = (c) => c.lessons[0] || Object.values(c.lessons)[0];
  const d = L(JSON.parse(fs.readFileSync(p.file, 'utf8'))).defs.entities;
  assert.equal(typeof d.app.x, 'number', 'the author\'s coordinates stay');
  assert.ok(d.catalog.x > 7);
});

test('a fix applied in the last round, never checked, does not stay in the course', () => {
  const p = project('rounds', pinnedTight);
  const before = fs.readFileSync(p.file, 'utf8');
  make(p, '--rounds', '1');
  const rep = reportOf(p);
  assert.ok(rep.fixes.length && rep.fixes.every((f) => f.reverted), JSON.stringify(rep.fixes));
  assert.deepEqual(JSON.parse(fs.readFileSync(p.file, 'utf8')), JSON.parse(before));
  assert.equal(rep.status, 'needs-content');
});
