import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoLayout } from '../skills/iso-explainer/scripts/lib/layout.mjs';

const block = () => ({ type: 'block' });
const screenX = (e) => 14 * (e.x + e.y);
const link = (from, to) => ({ from, to });

test('places a chain left to right on screen and straightens its links', () => {
  const ents = { a: block(), b: block(), c: block() };
  const links = { ab: link('a', 'b'), bc: link('b', 'c') };
  assert.deepEqual(autoLayout(ents, [], links).sort(), ['a', 'b', 'c']);
  assert.ok(screenX(ents.a) < screenX(ents.b) && screenX(ents.b) < screenX(ents.c));
  assert.equal(links.ab.via, 'straight');
});

test('keeps written coordinates and anchored entity types', () => {
  const ents = { a: { type: 'block', x: 7, y: -3 }, z: { type: 'zone', x0: 0, x1: 4, y0: 0, y1: 4 }, b: block() };
  autoLayout(ents, [], { ab: link('a', 'b') });
  assert.deepEqual([ents.a.x, ents.a.y], [7, -3]);
  assert.equal(ents.z.x, undefined);
  assert.equal(typeof ents.b.x, 'number');
});

test('a leaf of a hub shares its column instead of taking a new one', () => {
  const ents = { src: block(), in: block(), hub: block(), out: block(), end: block(), db: { type: 'db' } };
  autoLayout(ents, [], { s: link('src', 'in'), a: link('in', 'hub'), b: link('hub', 'out'), e: link('out', 'end'), c: link('hub', 'db') });
  // same column = same screen x (a slot step moves x and y in opposite directions)
  assert.ok(Math.abs(screenX(ents.db) - screenX(ents.hub)) < 1e-6);
  assert.ok(screenX(ents.out) > screenX(ents.hub));
});

test('a request/response cycle does not stretch into one long row', () => {
  const ents = { c: block(), api: block(), db: block() };
  autoLayout(ents, [], { req: link('c', 'api'), q: link('api', 'db'), back: link('db', 'c') });
  assert.ok(screenX(ents.c) < screenX(ents.api) && screenX(ents.api) < screenX(ents.db));
});

test('no two placed entities share a position, and inline step entities are placed too', () => {
  const ents = Object.fromEntries('abcdefghij'.split('').map((k) => [k, block()]));
  const links = Object.fromEntries('abcdefghi'.split('').map((k, i) => [k, link(k, 'abcdefghij'[i + 1])]));
  const steps = [{ scene: { entities: { extra: { type: 'block' } }, links: { x: link('j', 'extra') } } }];
  autoLayout(ents, steps, links);
  const all = [...Object.values(ents), steps[0].scene.entities.extra];
  assert.equal(new Set(all.map((e) => `${e.x},${e.y}`)).size, all.length);
});
