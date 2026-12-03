// Fix ladders (lib/autofix.mjs): the cases the Rotafácil demo course hit with make 1.9.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyRung, capture, restore, fixTarget } from '../skills/iso-explainer/scripts/lib/autofix.mjs';

const course = () => ({
  insides: { llm: { title: 'x', scene: { entities: { s: { type: 'block' }, m: { type: 'block' } }, links: { c: { from: 's', to: 'm', label: 'histórico do cliente' } } } } },
  lessons: [{
    id: 'falhas',
    defs: {
      entities: { api: { x: 0, y: 0 }, worker: { x: 8, y: 0 }, dlq: { x: 8, y: 8 }, cv: { x: 16, y: 0 }, z: { type: 'zone', x0: -2, x1: 18, y0: -2, y1: 10 } },
      links: { k: { from: 'worker', to: 'dlq', label: '5 falhas' }, h: { from: 'worker', to: 'cv' } },
    },
    steps: [{ scene: { links: { k: { style: 'dashed' } } } }],
  }],
});
const linkTarget = (ids, scope, extra = {}) => ({ key: `covers-link|x|${ids}`, code: 'covers-link', scope, ids, path: '', ...extra });

test('a link label inside a single-scene inside view can be moved', () => {
  const c = course();
  const r = applyRung(c, linkTarget(['c'], { inside: 'llm' }));
  assert.equal(r.rung, 0);
  assert.equal(c.insides.llm.scene.links.c.labelAt, 0.35);
});

test('a label longer than its line skips the labelAt rungs and opens room between pinned ends', () => {
  const t = fixTarget({ code: 'label-gap', path: 'lessons.falhas.steps[0].links.k', ids: ['k'], msg: 'x: "worker" and "dlq" are too close for the label "5 falhas" (~21 px of line; ~68 px label) — it will sit on an object' });
  assert.equal(t.short, true);
  const c = course();
  t.state = { shifts: [] };
  const r = applyRung(c, t);
  assert.match(r.did, /moved dlq/);
  const E = c.lessons[0].defs.entities;
  assert.equal(E.dlq.y, 12, 'the far end moves away along the link');
  assert.deepEqual([E.worker.y, E.api.y, E.cv.y], [0, 0, 0], 'what lies before the cut stays');
  assert.equal(E.z.y1, 14, 'a zone across the cut stretches');
  assert.equal(c.lessons[0].defs.links.k.labelAt, undefined);
});

test('restore puts back what a failed ladder touched, gaps included', () => {
  const c = course(), before = JSON.stringify(c);
  const t = linkTarget(['k'], { lesson: 'falhas' });
  const state = { snap: capture(c, t), shifts: [] };
  t.state = state;
  let r, from = 0;
  while ((r = applyRung(c, t, from))) from = r.rung + 1; // climb every rung, as make does when nothing works
  assert.notEqual(JSON.stringify(c), before);
  restore(c, t, state);
  assert.equal(JSON.stringify(c), before);
});
