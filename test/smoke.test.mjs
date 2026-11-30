import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkCourse } from '../skills/iso-explainer/scripts/lib/resolve.mjs';
import { install } from '../bin/iso-explainer.mjs';

const PKG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.join(PKG, 'skills', 'iso-explainer');
const CLI = path.join(PKG, 'bin', 'iso-explainer.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-'));
const courses = [
  ...fs.readdirSync(path.join(ROOT, 'examples')).filter((f) => f.endsWith('.json')).map((f) => path.join(ROOT, 'examples', f)),
  path.join(ROOT, 'assets', 'templates', 'starter.course.json'),
];

for (const file of courses) {
  const name = path.basename(file);

  test(`${name} validates with no errors or warnings`, async () => {
    const { errors, warnings } = await checkCourse(file);
    assert.deepEqual(errors, []);
    assert.deepEqual(warnings, []);
    const out = execFileSync(process.execPath, [CLI, 'validate', file], { encoding: 'utf8' });
    assert.match(out, / 0 warning\(s\)/, out);
  });

  test(`${name} builds a self-contained HTML through the CLI`, () => {
    const out = path.join(tmp, `${name}.html`);
    execFileSync(process.execPath, [CLI, 'build', file, '-o', out], { stdio: 'pipe' });
    const html = fs.readFileSync(out, 'utf8');
    assert.match(html, /window\.__COURSE__ = \{/);
    assert.doesNotMatch(html, /\{\{[A-Z_]+\}\}/, 'unreplaced template placeholder');
    assert.doesNotMatch(html, /<script[^>]+src=/, 'external script: output must be self-contained');
  });
}

// The GitHub Pages gallery must be rebuilt whenever the runtime or an example changes.
// English pages come from the skill's examples; the pt-BR gallery from the frozen copies in i18n/pt-BR/examples.
const EN = 'skills/iso-explainer/examples', PT = 'i18n/pt-BR/examples';
for (const [page, src] of [
  ['course', `${EN}/engineering-in-practice.course`], ['architecture', `${EN}/orders-architecture.docs`], ['story', `${EN}/orders-story.story`], ['catalog', `${EN}/looks-catalog.course`],
  ['pt-BR/curso', `${PT}/engenharia-na-pratica.course`], ['pt-BR/arquitetura', `${PT}/arquitetura-pedidos.docs`], ['pt-BR/historia', `${PT}/historia-pedidos.story`], ['pt-BR/catalogo', `${PT}/catalogo-looks.course`],
]) {
  test(`docs/${page}.html is up to date with ${src}.json`, () => {
    const out = path.join(tmp, `docs-${page.replace('/', '-')}.html`);
    execFileSync(process.execPath, [CLI, 'build', path.join(PKG, `${src}.json`), '-o', out], { stdio: 'pipe' });
    assert.ok(fs.readFileSync(out, 'utf8') === fs.readFileSync(path.join(PKG, 'docs', `${page}.html`), 'utf8'), `run: npx iso-explainer build ${src}.json -o docs/${page}.html`);
  });
}

test('validate exits 1 on a broken course', () => {
  const bad = path.join(tmp, 'bad.json');
  fs.writeFileSync(bad, JSON.stringify({ meta: {}, lessons: { x: { steps: [{ scene: { entities: { a: { type: 'nope' } } } }] } } }));
  assert.throws(() => execFileSync(process.execPath, [CLI, 'validate', bad], { stdio: 'pipe' }), (e) => e.status === 1);
});

test('install copies the skill and refuses to overwrite without --force', () => {
  const dest = path.join(tmp, 'skills', 'iso-explainer');
  install(dest);
  for (const f of ['SKILL.md', 'scripts/build.mjs', 'assets/runtime/engine.js', 'references/schema.md']) {
    assert.ok(fs.existsSync(path.join(dest, f)), f);
  }
  assert.throws(() => install(dest), /already exists/);
  install(dest, { force: true });
});

test('CLI install --dir works end to end', () => {
  const out = execFileSync(process.execPath, [CLI, 'install', '--dir', path.join(tmp, 'agent')], { encoding: 'utf8' });
  assert.match(out, /installed/);
  assert.ok(fs.existsSync(path.join(tmp, 'agent', 'iso-explainer', 'SKILL.md')));
});
