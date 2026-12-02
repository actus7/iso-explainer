// Course art: untrusted SVG files cleaned into plain shapes, validated by name and painted on block faces.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sanitizeSvg, loadArt } from '../skills/iso-explainer/scripts/lib/art.mjs';
import { checkCourse } from '../skills/iso-explainer/scripts/lib/resolve.mjs';
import { ART, RENDER, withDefaults } from '../skills/iso-explainer/assets/runtime/engine.js';

const PKG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const STARTER = path.join(PKG, 'skills', 'iso-explainer', 'assets', 'templates', 'starter.course.json');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-art-'));
const LOGO = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 10"><rect width="20" height="10" fill="#3b6fd8"/></svg>';

test('sanitizeSvg removes scripts, handlers, embedded documents and outside references', () => {
  const r = sanitizeSvg(`<svg viewBox="0 0 10 10" onload="x()"><script>alert(1)</script>
    <rect width="5" height="5" onclick="x()" fill="url(https://evil.test/a.svg#p)"/>
    <use href="https://evil.test/x.svg#a"/><use xlink:href="javascript:alert(1)"/>
    <foreignObject><div>hi</div></foreignObject><image href="data:image/png;base64,AA"/>
    <a href="https://evil.test"><circle r="2"/></a><path d="M0 0" style="fill:red;behavior:url(x.htc)"/></svg>`, 'p-');
  assert.ok(!r.error, r.error);
  assert.doesNotMatch(r.svg, /script|onload|onclick|evil|javascript|foreignObject|<image|<a\b|data:|behavior/i);
  assert.deepEqual(r.dropped.sort(), ['<a>', '<foreignobject>', '<image>', '<script>']);
  assert.match(r.svg, /<path d="M0 0" fill="red"\/>/);
});

test('sanitizeSvg namespaces ids, keeps class styles and upper-cases colours for the dark theme', () => {
  const r = sanitizeSvg(`<?xml version="1.0"?><!-- an export that mentions <style> in a comment -->
    <svg viewBox="0 0 10 10"><defs><style>.a{fill:url(#g);} .b, .c{stroke:#abcdef;stroke-width:2}</style>
    <linearGradient id="g"><stop offset="0" stop-color="#ff0000"/></linearGradient></defs>
    <rect class="a" width="5" height="5"/><path class="c" d="M0 0L5 5" stroke-width="9"/><use href="#g"/>
    <text x="1" y="9">A &amp; B</text></svg>`, 'art-x-');
  assert.ok(!r.error, r.error);
  assert.match(r.svg, /<linearGradient id="art-x-g">/);
  assert.match(r.svg, /<rect width="5" height="5" fill="url\(#art-x-g\)"\/>/);
  assert.match(r.svg, /<path d="M0 0L5 5"(?=[^>]*stroke="#ABCDEF")(?=[^>]*stroke-width="2")/, 'class rules beat presentation attributes');
  assert.match(r.svg, /stop-color="#FF0000"/);
  assert.match(r.svg, /<use href="#art-x-g"\/>/);
  assert.match(r.svg, /<text x="1" y="9">A &amp; B<\/text>/);
  assert.deepEqual(r.vb, [0, 0, 10, 10]);
});

test('sanitizeSvg rejects files that are not a complete SVG', () => {
  assert.match(sanitizeSvg('<html><body/></html>', 'p-').error, /<svg> root/);
  assert.match(sanitizeSvg('<svg viewBox="0 0 1 1"><path d="M0 0"/>', 'p-').error, /not closed/);
  assert.match(sanitizeSvg('<svg><path d="M0 0"/></svg>', 'p-').error, /viewBox/);
  assert.deepEqual(sanitizeSvg('<svg width="40px" height="20"><path d="M0 0"/></svg>', 'p-').vb, [0, 0, 40, 20]);
});

test('loadArt reports bad names, missing files and non-SVG paths with a JSON path', () => {
  fs.writeFileSync(path.join(tmp, 'ok.svg'), LOGO);
  fs.writeFileSync(path.join(tmp, 'empty.svg'), '<svg viewBox="0 0 1 1"><script>x</script></svg>');
  const r = loadArt({ ok: './ok.svg', Bad: './ok.svg', gone: './nope.svg', pic: './logo.png', empty: './empty.svg' }, tmp);
  assert.deepEqual(Object.keys(r.art), ['ok']);
  assert.ok(r.errors.some((e) => e.startsWith('art.Bad:')));
  assert.ok(r.errors.some((e) => e.startsWith('art.gone:') && /not found/.test(e)));
  assert.ok(r.errors.some((e) => e.startsWith('art.pic:') && /\.svg/.test(e)));
  assert.ok(r.errors.some((e) => e.startsWith('art.empty:') && /nothing drawable/.test(e)));
});

test('a course ships cleaned art, validates art names and does not flag art blocks as plain cubes', async () => {
  fs.writeFileSync(path.join(tmp, 'acme.svg'), LOGO);
  const course = JSON.parse(fs.readFileSync(STARTER, 'utf8'));
  course.art = { acme: './acme.svg' };
  const lesson = Array.isArray(course.lessons) ? course.lessons[0] : Object.values(course.lessons)[0];
  const scene = lesson.steps[0].scene.entities;
  scene.brand = { type: 'block', x: 30, y: 30, s: 4, art: 'acme', label: 'Acme' };
  scene.typo = { type: 'block', x: 40, y: 40, s: 4, art: 'acmee', look: 'box' };
  scene.dev = { type: 'device', x: 50, y: 50, art: 'acme' };
  const file = path.join(tmp, 'course.json');
  fs.writeFileSync(file, JSON.stringify(course));
  const { course: out, errors, warnings } = await checkCourse(file);
  assert.deepEqual(Object.keys(out.art), ['acme']);
  assert.match(out.art.acme.svg, /fill="#3B6FD8"/);
  assert.ok(errors.some((e) => /typo: unknown art "acmee"/.test(e)), errors.join('\n'));
  assert.ok(warnings.some((w) => /dev: art is only drawn on blocks/.test(w)));
  assert.ok(!warnings.some((w) => /plain cube: .*\bbrand\b/.test(w)), warnings.join('\n'));
});

test('a block wearing art paints it on the front face and names itself on a plate below', () => {
  ART.acme = { vb: [0, 0, 20, 10], svg: '<g><rect width="20" height="10" fill="#3B6FD8"/></g>' };
  const r = RENDER.block(withDefaults({ type: 'block', x: 0, y: 0, s: 4, art: 'acme', label: ['Acme'] }));
  // front face x = x1 = 2 from y0 = -2: origin iso(2, -2, 46) = [0, -18], u along +y, v down
  assert.match(r.body, /<g class="art" transform="matrix\(1 -0\.5 0 1 0 -18\)"><svg [^>]*viewBox="0 0 20 10"/);
  assert.doesNotMatch(r.body, />Acme</, 'the name is not written on the faces');
  assert.match(r.over, /Acme/, 'the name is on the plate');
  const missing = RENDER.block(withDefaults({ type: 'block', x: 0, y: 0, s: 4, art: 'nope', label: ['X'] }));
  assert.doesNotMatch(missing.body, /class="art"/);
  delete ART.acme;
});

test('an out-of-range numeric entity in art text is replaced, not thrown', () => {
  const r = sanitizeSvg('<svg viewBox="0 0 10 10"><text x="1" y="5">A&#x110000;B&#99999999;</text></svg>', 'art-x-');
  assert.ok(!r.error, r.error);
  assert.match(r.svg, /A�B�/);
});
