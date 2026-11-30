// Malformed courses must come back as diagnostics with a JSON path, never as a crash.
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
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-val-'));
const starter = () => JSON.parse(fs.readFileSync(STARTER, 'utf8'));
const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8' });

function fixture(name, mutate) {
  const file = path.join(tmp, `${name}.json`);
  if (typeof mutate === 'string') fs.writeFileSync(file, mutate);
  else { const c = starter(); mutate(c); fs.writeFileSync(file, JSON.stringify(c)); }
  return file;
}

const CASES = [
  ['numeric body', (c) => { c.lessons[0].steps[0].body = 42; }, /lessons\.agente-ferramentas\.steps\[0\]\.body/],
  ['body with a non-string paragraph', (c) => { c.lessons[0].steps[0].body = ['ok', { x: 1 }]; }, /steps\[0\]\.body/],
  ['inside with empty steps', (c) => { c.lessons[0].defs.entities.app.inside = { title: 'x', steps: [] }; }, /\.inside: needs at least one step/],
  ['module lessons not an array', (c) => { c.modules[0].lessons = 'agente-ferramentas'; }, /modules\[0\]\.lessons: must be an array/],
  ['scene entities as an array', (c) => { c.lessons[0].steps[0].scene.entities = ['user']; }, /steps\[0\]\.scene\.entities: must be an object/],
  ['flows not an array', (c) => { c.lessons[0].steps[0].scene.flows = { route: 'ask' }; }, /steps\[0\]\.scene\.flows: must be an array/],
  ['routes with a bad path', (c) => { c.lessons[0].steps[0].scene.flows = [{ routes: [{ path: 5 }] }]; }, /flows\[0\]\.routes\[0\]\.path/],
  ['step that is not an object', (c) => { c.lessons[0].steps[1] = 'oops'; }, /steps\[1\]: must be an object/],
  ['malformed JSON', '{ "meta": { "title": "x" ', /course: /],
];

for (const [name, mutate, path_] of CASES) {
  test(`validate --json reports ${name} with a path and exits 1`, () => {
    const file = fixture(name.replace(/\W+/g, '-'), mutate);
    const r = run('validate', file, '--json');
    assert.equal(r.status, 1, r.stderr);
    const { errors } = JSON.parse(r.stdout);
    assert.ok(errors.some((e) => path_.test(e)), `expected ${path_} in ${JSON.stringify(errors)}`);
  });
}

test('a module lesson that does not exist warns (it renders as "coming soon")', () => {
  const r = run('validate', fixture('soon', (c) => { c.modules[0].lessons.push('nao-existe'); }), '--json');
  assert.equal(r.status, 0);
  assert.ok(JSON.parse(r.stdout).warnings.some((w) => /modules\[0\]\.lessons\[1\]: unknown lesson "nao-existe"/.test(w)));
});

test('build refuses a malformed course and writes nothing', () => {
  const out = path.join(tmp, 'never.html');
  const r = run('build', fixture('build-bad', (c) => { c.lessons[0].steps[0].body = 42; }), '-o', out);
  assert.equal(r.status, 1);
  assert.ok(!fs.existsSync(out));
});

test('build reports the same geometry warnings as validate', () => {
  const file = fixture('geo', (c) => { Object.assign(c.lessons[0].defs.entities.user, { x: 0, y: 0 }); Object.assign(c.lessons[0].defs.entities.app, { x: 1, y: 0 }); });
  const v = JSON.parse(run('validate', file, '--json').stdout).warnings.filter((w) => /overlapping|touching/.test(w));
  assert.ok(v.length);
  const b = run('build', file, '-o', path.join(tmp, 'geo.html'));
  assert.equal(b.status, 0, b.stderr);
  for (const w of v) assert.ok(b.stderr.includes(w), w);
});

test('a block the engine would draw as a plain cube warns; look "box" or a look-naming glyph opts out', () => {
  const warns = (mutate) => JSON.parse(run('validate', fixture(`plain-${Math.random().toString(36).slice(2)}`, mutate), '--json').stdout).warnings.filter((w) => /plain cube/.test(w));
  const ents = (c) => c.lessons[0].defs.entities;
  assert.deepEqual(warns(() => {}), []); // the starter gives every block a look
  const w = warns((c) => { delete ents(c).ship.look; });
  assert.equal(w.length, 1);
  assert.match(w[0], /^lessons\.agente-ferramentas: blocks drawn as a plain cube: ship —/);
  assert.deepEqual(warns((c) => { ents(c).ship.look = 'box'; }), []);
  assert.deepEqual(warns((c) => { delete ents(c).ship.look; ents(c).ship.glyph = 'credit-card'; }), []); // glyph → external
});

test('build writes .iso-explainer/<id>/index.html by default and asks about versioning until the folder is ignored', () => {
  const proj = fs.mkdtempSync(path.join(tmp, 'proj-'));
  const git = (...a) => spawnSync('git', a, { cwd: proj, encoding: 'utf8' });
  if (git('init', '-q').status !== 0) return; // no git on this machine: the note is git-only
  const build = (...a) => spawnSync(process.execPath, [CLI, 'build', ...a], { cwd: proj, encoding: 'utf8' });
  const NOTE = /note: \.iso-explainer\/ is neither in \.gitignore nor versioned/;
  // a course already in its folder builds beside itself
  fs.mkdirSync(path.join(proj, '.iso-explainer', 'agentes'), { recursive: true });
  fs.copyFileSync(STARTER, path.join(proj, '.iso-explainer', 'agentes', 'course.json'));
  let r = build(path.join('.iso-explainer', 'agentes', 'course.json'));
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(proj, '.iso-explainer', 'agentes', 'index.html')));
  assert.match(r.stdout, NOTE);
  // a course anywhere else builds into .iso-explainer/<meta.id>/
  fs.copyFileSync(STARTER, path.join(proj, 'c.json'));
  fs.writeFileSync(path.join(proj, '.gitignore'), '.iso-explainer/\n');
  r = build('c.json');
  assert.equal(r.status, 0, r.stderr);
  assert.ok(fs.existsSync(path.join(proj, '.iso-explainer', starter().meta.id, 'index.html')));
  assert.doesNotMatch(r.stdout, NOTE);
  // -o still wins
  r = build('c.json', '-o', 'out/x.html');
  assert.ok(fs.existsSync(path.join(proj, 'out', 'x.html')));
});
