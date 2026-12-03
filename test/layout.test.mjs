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

// The demo course (docs mode, Rotafácil) drew the client below the edge proxy and the queue at the bottom of
// its column: the main path zigzagged across the stage.
const row = (e) => e.x - e.y; // same row on screen = same x − y
const demo = () => {
  const ents = Object.fromEntries(['app', 'nginx', 'web', 'api', 'stripe', 'llm', 'redis', 'pg', 'fila', 'worker', 'correio', 'cron'].map((k) => [k, block()]));
  ents.app = { type: 'device' };
  const links = { a: link('app', 'nginx'), b: link('nginx', 'api'), n: link('nginx', 'web'), c: link('api', 'stripe'), d: link('api', 'redis'),
    e: link('api', 'pg'), f: link('api', 'fila'), g: link('fila', 'worker'), h: link('worker', 'correio'), i: link('api', 'llm'), j: link('cron', 'pg') };
  autoLayout(ents, [], links);
  return ents;
};

test('a worker whose ways out are all dead ends still hands the flow on; a labelled leaf gets room', () => {
  const ents = { api: block(), fila: block(), worker: block(), cv: block(), dlq: block() };
  const links = { f: link('api', 'fila'), g: link('fila', 'worker'), h: link('worker', 'cv'), k: { ...link('worker', 'dlq'), label: '5 falhas' } };
  autoLayout(ents, [], links);
  assert.ok(screenX(ents.cv) > screenX(ents.worker), 'the partner takes the next column');
  assert.equal(row(ents.cv), row(ents.worker));
  assert.ok(Math.abs(screenX(ents.dlq) - screenX(ents.worker)) < 2, 'the DLQ hangs below the worker (coordinates round to 0.1)');
  const plain = { api: block(), fila: block(), worker: block(), cv: block(), dlq: block() };
  autoLayout(plain, [], { ...links, k: link('worker', 'dlq') });
  assert.ok(row(ents.dlq) - row(ents.worker) > row(plain.dlq) - row(plain.worker), 'more room under a labelled link');
});

test('columns open up for a long link label', () => {
  const short = { s: block(), m: block() }, long = { s: block(), m: block() };
  autoLayout(short, [], { c: { ...link('s', 'm'), label: 'llm' } });
  autoLayout(long, [], { c: { ...link('s', 'm'), label: 'histórico do cliente' } });
  const gap = (e) => screenX(e.m) - screenX(e.s) - 28 * 4; // visible line between two s = 4 blocks
  assert.equal(gap(short), screenX(short.m) - screenX(short.s) - 112);
  assert.ok(gap(long) >= 20 * 5.8 + 22 + 16, `${gap(long)} px of line for a 20-char label`);
});

test('the entry of the flow opens the first column even when it talks to one component only', () => {
  const e = demo();
  assert.ok(screenX(e.app) < screenX(e.nginx), 'the client comes before the proxy, not beside it');
});

test('in a column, the entity that carries the flow on sits on the main row; dead ends hang below', () => {
  const e = demo();
  assert.equal(row(e.fila), row(e.api), 'the queue continues api → worker on the same row');
  assert.equal(row(e.worker), row(e.api));
  for (const k of ['stripe', 'llm', 'redis', 'pg']) assert.ok(row(e[k]) > row(e.fila), `${k} hangs below the main row`);
});
