// The audit never dead-ends: with no browser driver (ISX_BROWSER=static) snapshot still writes a
// report.json (method "static") from the engine's own renderers, and still catches crowded entities.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'iso-explainer.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-ladder-'));
const run = (...a) => spawnSync(process.execPath, [CLI, ...a], { encoding: 'utf8', env: { ...process.env, ISX_BROWSER: 'static' } });

function page(name, course) {
  const json = path.join(tmp, `${name}.json`), html = path.join(tmp, `${name}.html`);
  fs.writeFileSync(json, JSON.stringify(course));
  const b = spawnSync(process.execPath, [CLI, 'build', json, '-o', html, '--force'], { encoding: 'utf8' });
  assert.equal(b.status, 0, b.stderr);
  return html;
}
const reportOf = (dir) => JSON.parse(fs.readFileSync(path.join(dir, 'report.json'), 'utf8'));

test('static audit passes a clean example and says which method ran', () => {
  const html = page('clean', JSON.parse(fs.readFileSync(path.join(PKG, 'skills', 'iso-explainer', 'assets', 'templates', 'starter.course.json'), 'utf8')));
  const out = path.join(tmp, 'shots-clean');
  const r = run('snapshot', html, '--out', out);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const rep = reportOf(out);
  assert.equal(rep.method, 'static');
  assert.equal(rep.skipped, 'browser');
  assert.deepEqual(rep.issues, []);
});

test('static audit catches a name plate on another entity, with ids make.mjs can fix', () => {
  const html = page('crowded', { meta: { title: 'c' }, lessons: [{ id: 'x', title: 'X', steps: [
    { title: 't', short: 's', scene: { entities: { a: { x: 0, y: 0, look: 'box', label: 'API', tags: ['a long pill here', 'another pill'] }, b: { x: 3, y: 0, look: 'box', label: 'DB', tags: ['one more long pill'] } } } }] }] });
  const out = path.join(tmp, 'shots-crowded');
  const r = run('snapshot', html, '--out', out);
  assert.equal(r.status, 1);
  const rep = reportOf(out);
  assert.ok(rep.issues.length > 0);
  for (const i of rep.issues) {
    assert.ok(['overlap', 'covers'].includes(i.code));
    assert.equal(i.lesson, 'x');
    assert.ok(i.ids.length === 2 && i.ids.every((id) => ['a', 'b'].includes(id)));
  }
});
