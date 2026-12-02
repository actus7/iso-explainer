// Structured findings: every code make.mjs relies on must come out of the real validator messages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkCourse } from '../skills/iso-explainer/scripts/lib/resolve.mjs';
import { toFindings } from '../skills/iso-explainer/scripts/lib/findings.mjs';

const PKG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-findings-'));

const step = (over = {}) => ({ title: 'T', short: 'S', body: 'b', scene: {}, ...over });
const COURSE = {
  meta: { title: 'F', mode: 'docs' },
  modules: [{ id: 'm', title: 'M', lessons: ['a', 'ghost-lesson'] }],
  lessons: [
    { id: 'a', title: 'A', steps: [
      step({ chapter: 'component', short: 'A very long short label', scene: {
        entities: {
          api: { x: 0, y: 0, label: 'A label far too long here', glyph: 'zap' },
          db: { x: 1, y: 1, look: 'database' },
          far: { x: 30, y: 0, look: 'server' }, near: { x: 33.5, y: 0, look: 'server' },
        },
        links: { fn: { from: 'far', to: 'near', label: 'a long link label' } },
      } }),
      step({ chapter: 'flow' }),
    ] },
    { id: 'orphan', title: 'O', steps: [step(), step()] },
  ],
};

test('validator messages map to stable codes with the ids they are about', async () => {
  const file = path.join(tmp, 'c.json');
  fs.writeFileSync(file, JSON.stringify(COURSE));
  const { errors, warnings } = await checkCourse(file);
  const f = toFindings(errors, warnings);
  const by = (code) => f.filter((x) => x.code === code);
  assert.deepEqual(by('overlap')[0]?.ids.sort(), ['api', 'db']);
  assert.deepEqual(by('label-gap')[0]?.ids, ['fn']);
  assert.ok(by('plain-cube')[0]?.ids.includes('api'));
  assert.equal(by('short-long')[0]?.path, 'lessons.a.steps[0]');
  assert.deepEqual(by('label-long')[0]?.ids, ['api']);
  assert.equal(by('lesson-unlisted')[0]?.path, 'lessons.orphan');
  assert.equal(by('lesson-unknown')[0]?.path, 'modules[0].lessons[1]');
  assert.equal(by('chapter-first')[0]?.path, 'lessons.a.steps[0]');
  assert.ok(by('no-inside')[0]?.ids.includes('far'));
  const other = f.filter((x) => x.code === 'other');
  assert.deepEqual(other, [], `unclassified: ${other.map((x) => x.msg).join('\n')}`);
});

test('validate --json adds findings next to the old string lists', () => {
  const file = path.join(tmp, 'c.json');
  fs.writeFileSync(file, JSON.stringify(COURSE));
  const r = spawnSync(process.execPath, [path.join(PKG, 'bin', 'iso-explainer.mjs'), 'validate', file, '--json'], { encoding: 'utf8' });
  const out = JSON.parse(r.stdout);
  assert.ok(Array.isArray(out.errors) && Array.isArray(out.warnings) && typeof out.warnings[0] === 'string');
  assert.equal(out.findings.length, out.errors.length + out.warnings.length);
  for (const x of out.findings) assert.deepEqual(Object.keys(x), ['level', 'code', 'path', 'ids', 'msg']);
});
