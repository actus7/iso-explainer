#!/usr/bin/env node
// Browser smoke test: builds every example into a temp dir and drives the offline HTML in Chromium.
// Covers boot + initial hash, advancing and replay, both themes, pause/resume, scenes with traffic,
// and opening/closing every inside (native scene and HTML figure). Any page error or console error fails.
//   node scripts/browser-smoke.mjs            (needs Playwright, or Chrome/Edge + PLAYWRIGHT_PATH; see scripts/lib/browser.mjs)
// Exit 0 = pass, 1 = failure, 2 = no browser available.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChromium } from '../skills/iso-explainer/scripts/lib/browser.mjs';

const PKG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = path.join(PKG, 'skills', 'iso-explainer');
const only = process.argv[2]; // optional: one example file name
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-browser-'));
const jsonIn = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => path.join(dir, f));
const examples = [...jsonIn(path.join(ROOT, 'examples')), ...jsonIn(path.join(PKG, 'i18n', 'pt-BR', 'examples')), // English examples + the pt-BR gallery
  path.join(ROOT, 'assets', 'templates', 'starter.course.json')].filter((f) => !only || path.basename(f) === only);

const { browser, error } = await launchChromium();
if (!browser) { console.error(error); process.exit(2); }

const failures = [];
const check = (ok, msg) => { if (!ok) failures.push(msg); return ok; };
const T = 15000;

async function smoke(file) {
  const name = path.basename(file);
  const html = path.join(tmp, `${name}.html`);
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build.mjs'), file, '-o', html], { stdio: 'pipe' });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, offline: true });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  const settled = () => page.waitForFunction(() => window.__isx && !window.__isx.state.animating, null, { timeout: T });
  const state = () => page.evaluate(() => window.__isx.state);
  const at = (step) => page.waitForFunction((n) => window.__isx.state.step === n && !window.__isx.state.animating, step, { timeout: T }).then(() => true, () => false);

  const lid = await page.goto(pathToFileURL(html).href).then(() => page.evaluate(() => Object.keys(window.__COURSE__.lessons)[0]));
  await page.evaluate((h) => { location.hash = h; }, `#/${lid}/2`);
  await settled();
  let s = await state();
  check(s.lessonId === lid && s.step === 1, `${name}: hash #/${lid}/2 should open step index 1, got ${JSON.stringify(s)}`);

  await page.keyboard.press('ArrowRight');
  check(await at(2), `${name}: ArrowRight should advance to step index 2`);
  await page.keyboard.press('ArrowLeft');
  check(await at(1), `${name}: ArrowLeft should go back`);
  await page.keyboard.press('r');
  check(await at(1), `${name}: replay should keep the step`);

  const theme = () => page.evaluate(() => document.documentElement.dataset.theme || 'light');
  const t0 = await theme();
  await page.click('#theme-btn');
  check(await theme() !== t0, `${name}: theme button should switch theme`);
  await page.click('#theme-btn');

  await page.click('#pause');
  check(await page.evaluate(() => window.__isx.stage.paused), `${name}: pause should pause the stage`);
  await page.click('#pause');
  check(!(await page.evaluate(() => window.__isx.stage.paused)), `${name}: pause again should resume`);

  // walk every step; where there is traffic, packets must actually appear; open each inside once
  const n = await page.evaluate((l) => window.__COURSE__.lessons[l].steps.length, lid);
  const seen = new Set();
  let traffic = false;
  for (let i = 1; i <= n; i++) {
    await page.evaluate((h) => { location.hash = h; }, `#/${lid}/${i}`);
    await settled();
    const flows = await page.evaluate(() => window.__isx.stage.flows.length);
    if (flows) {
      traffic = true;
      await page.waitForFunction(() => window.__isx.stage.packets.length > 0, null, { timeout: T })
        .catch(() => check(false, `${name}: step ${i} has flows but no packets appeared`));
    }
    const ids = await page.evaluate(() => [...window.__isx.stage.ents.values()].filter((e) => e.cur.inside).map((e) => [e.id, e.cur.inside]));
    for (const [id, key] of ids) {
      if (seen.has(key)) continue;
      seen.add(key);
      const kind = await page.evaluate((k) => window.__COURSE__.insides[k].kind, key);
      await page.evaluate((h) => { location.hash = h; }, `#/${lid}/${i}/${id}`);
      const open = await page.waitForFunction(() => !document.querySelector('#inspect').hidden, null, { timeout: T }).then(() => true, () => false);
      if (!check(open, `${name}: inside "${key}" (${kind}) did not open`)) continue;
      const ready = await page.waitForFunction(() => window.__isx.state.inside?.ready, null, { timeout: T }).then(() => true, () => false);
      check(ready, `${name}: inside "${key}" (${kind}) never became ready (figure not loaded / scene not drawn)`);
      if (kind === 'html') {
        check(await page.locator('#inspect-body iframe').count() === 1, `${name}: figure "${key}" has no iframe`);
      } else {
        check(await page.locator('#inspect-canvas svg').count() > 0, `${name}: native inside "${key}" drew no stage`);
      }
      await page.keyboard.press('Escape');
      const closed = await page.waitForFunction(() => document.querySelector('#inspect').hidden, null, { timeout: T }).then(() => true, () => false);
      check(closed, `${name}: inside "${key}" did not close with Escape`);
    }
  }
  // course art: the first step that shows a block wearing art must paint it, with size, on the stage
  const artAt = await page.evaluate(() => {
    for (const [l, L] of Object.entries(window.__COURSE__.lessons)) {
      const i = L.steps.findIndex((s) => Object.values(s.scene.entities).some((e) => e.art && window.__COURSE__.art?.[e.art]));
      if (i >= 0) return `#/${l}/${i + 1}`;
    }
    return null;
  });
  if (artAt) {
    await page.evaluate((h) => { location.hash = h; }, artAt);
    await settled();
    const box = await page.evaluate(() => { const r = document.querySelector('#stage .art svg')?.getBoundingClientRect(); return r && r.width * r.height; });
    check(box > 100, `${name}: ${artAt} shows a block with art but no art was painted`);
  }
  for (const e of errors) failures.push(`${name}: ${e}`);
  await ctx.close();
  return { name, steps: n, insides: seen.size, traffic };
}

// The layout audit (snapshot.mjs) must stay sharp after its speed-ups: a course with pills piled on top of
// each other is still caught, and a clean example with inside views still passes and shoots them.
const BAD = { meta: { title: 'bad' }, metricDefs: { lat: { label: 'Latency', format: 'ms' } }, lessons: [{ id: 'x', title: 'X', metrics: ['lat'], steps: [
  { title: 'a', short: 'a', metrics: { lat: 10 }, scene: { entities: { a: { x: 0, y: 0, look: 'box', label: 'API', tags: ['a long pill here', 'another pill'] }, b: { x: 2, y: 1, look: 'box', label: 'DB', tags: ['one more long pill'] } }, links: { ab: { from: 'a', to: 'b', label: 'a long link label' } }, flows: [{ route: 'ab' }] } },
  { title: 'b', short: 'b', metrics: { lat: 9000 }, scene: { entities: { c: { x: -1, y: 1, look: 'box', label: 'C', tags: ['yet another'] } } } }] }] };
function audit(file, ...flags) {
  // no --out: the report must land in shots/ beside the page (the .iso-explainer/<id>/ layout)
  const html = path.join(tmp, `audit-${path.basename(file)}`, 'index.html'), out = path.join(path.dirname(html), 'shots');
  execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build.mjs'), file, '-o', html, '--force'], { stdio: 'pipe' });
  const r = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'snapshot.mjs'), html, '--fast', ...flags], { encoding: 'utf8' });
  return { status: r.status, stdout: r.stdout, report: JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')) };
}
function auditChecks() {
  const bad = path.join(tmp, 'bad.course.json'); fs.writeFileSync(bad, JSON.stringify(BAD));
  const b = audit(bad);
  check(b.status === 1 && b.report.issues.some((i) => i.kind === 'overlap'), `audit: overlapping pills were not reported (exit ${b.status}, ${b.report.issues.length} issue(s))`);
  const good = audit(path.join(ROOT, 'examples', 'engineering-in-practice.course.json'), '--insides');
  check(good.status === 0, `audit: clean example failed:\n${good.stdout.slice(-800)}`);
  check(+(/\((\d+) of inside views\)/.exec(good.stdout)?.[1] ?? 0) > 0, `audit: no inside view was shot:\n${good.stdout.slice(-300)}`);
  console.log(`· audit: ${b.report.issues.length} issue(s) caught on the broken course, clean example passed (${good.report.shots.length} shots)`);
}

try {
  for (const f of examples) {
    const r = await smoke(f);
    console.log(`· ${r.name}: ${r.steps} steps, ${r.insides} inside view(s)${r.traffic ? ', traffic' : ''}`);
  }
  if (!only) auditChecks();
} catch (e) {
  failures.push(`crash: ${e.message}`);
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
for (const f of failures) console.error(`✗ ${f}`);
console.log(failures.length ? `\n✗ ${failures.length} failure(s)` : '\n✓ browser smoke passed');
process.exit(failures.length ? 1 : 0);
