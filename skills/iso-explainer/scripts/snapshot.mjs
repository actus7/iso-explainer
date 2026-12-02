#!/usr/bin/env node
// Visual QA: screenshot every step of a built course and audit the layout.
//   node scripts/snapshot.mjs .iso-explainer/<id>/index.html [--out dir, default: shots/ beside the page] [--lesson id] [--step n]
//        [--viewport desktop|tablet|mobile|all] [--theme light|dark|both] [--wait 2700] [--insides] [--fast]
// --insides also opens every drill-down (once per inside per lesson) and shoots it.
// --fast shoots settled scenes without waiting for traffic: quick checks while authoring (deliver with the default).
// Writes PNGs + report.json. Exit 1 on a capture that never reached its step or inside view (report.failures),
// console errors or any layout issue (overlap, covers, clipped, hud, blocked); --lenient fails only on
// failures, console errors and blocked controls.
// Browser ladder (lib/browser.mjs): Playwright local → PLAYWRIGHT_PATH → global → Chrome/Edge over DevTools
// (Node ≥ 22) → static audit in Node (no screenshots). report.json says which ran in `method`.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchChromium } from './lib/browser.mjs';
import { staticAudit } from './lib/static-audit.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const BOOL = new Set(['--insides', '--lenient', '--fast']); // flags without a value
const file = args.find((a, i) => !a.startsWith('-') && !(args[i - 1]?.startsWith('-') && !BOOL.has(args[i - 1])));
if (!file) { console.error('usage: node scripts/snapshot.mjs <built.html> [--out dir] [--lesson id] [--step n] [--viewport desktop|tablet|mobile|all] [--theme light|dark|both] [--insides] [--lenient] [--fast] [--wait ms]'); process.exit(2); }
const out = path.resolve(opt('--out') ?? path.join(path.dirname(path.resolve(file)), 'shots')); // default: shots/ beside the page
const wait = +opt('--wait', 2700);
const fast = args.includes('--fast'); // settled scenes only, no traffic wait: for quick checks while authoring
const trafficWait = Math.max(600, wait - 2000);
const VP = { desktop: [1440, 900, 1], tablet: [1024, 768, 1], mobile: [390, 844, 2] };
const vps = opt('--viewport', 'desktop') === 'all' ? Object.keys(VP) : [opt('--viewport', 'desktop')];
const themes = opt('--theme', 'light') === 'both' ? ['light', 'dark'] : [opt('--theme', 'light')];
fs.mkdirSync(out, { recursive: true });

const { browser, method, error } = await launchChromium();
if (!browser) { // last rung: geometry audit in Node, no screenshots (lib/static-audit.mjs)
  console.error(`${error}\nfalling back to the static audit (entities only, no screenshots, no link labels/HUD/clicks)`);
  const rep = staticAudit(file, { lesson: opt('--lesson'), step: opt('--step') });
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(rep, null, 2));
  for (const i of rep.issues) console.log(`${i.lesson || i.inside} · step ${i.step}: ${i.kind}: ${i.msg}`);
  console.log(rep.issues.length ? `\n✗ ${rep.issues.length} layout issue(s) (static audit) — fix them and run again` : '\n✓ no layout issues (static audit: install Playwright for the full audit)');
  process.exit(rep.issues.length ? 1 : 0);
}
const url = pathToFileURL(path.resolve(file)).href;
const report = { method, shots: [], consoleErrors: [], issues: [], failures: [] };

// In-page audit of one stage (the main one, or the mini stage of an open inside view):
//   overlap  two labels/pills on top of each other
//   covers   a label or pill on top of another entity's body (the object can't be read)
//   clipped  a label sticking out of the stage card
//   hud      a label under the metric chips, tools or legend
//   blocked  a visible control whose centre doesn't receive the click (something is painted over it)
const audit = (inside) => {
  const root = inside ? document.querySelector('#inspect') : document.querySelector('#stage');
  const svg = (inside ? document.querySelector('#inspect-canvas') : document.querySelector('#canvas'))?.querySelector('svg');
  if (!root || !svg) return [];
  const hud = [...root.querySelectorAll(inside ? '.mini-chip, #inspect-legend span' : '#hud .chip, .stage__tools .tool:not([hidden]), #legend span')].map((n) => n.getBoundingClientRect());
  const visible = (n) => { let o = 1; for (let p = n; p && p !== svg; p = p.parentElement) o *= +(getComputedStyle(p).opacity || 1); return o > 0.72; }; // same rule as the camera: dim ≥ 0.5 is context, which a focus step may cut at the frame
  const items = [...svg.querySelectorAll('.layer-over > g, .layer-hud > g')]
    .flatMap((g) => [...g.querySelectorAll('.pill'), ...(g.closest('.layer-hud') ? [g] : [])])
    .filter(visible)
    .map((n) => ({ r: n.getBoundingClientRect(), text: n.textContent.trim().slice(0, 40), owner: n.closest('g[data-id]')?.dataset.id || null, link: n.closest('g[data-link]')?.dataset.link || null, hudCard: !!n.closest('.layer-hud') }))
    .filter((x) => x.r.width > 2 && x.r.height > 2);
  // entity bodies: the drawn object (look or shape), shrunk so that soft shadows and outlines don't count
  const bodies = [...svg.querySelectorAll('.layer-ents > g[data-id]')].filter((g) => visible(g)).map((g) => {
    const b = (g.querySelector('.look') || g).getBoundingClientRect(), sx = b.width * 0.2, sy = b.height * 0.2;
    return { id: g.dataset.id, r: { left: b.left + sx, right: b.right - sx, top: b.top + sy, bottom: b.bottom - sy } };
  }).filter((x) => x.r.right > x.r.left && x.r.bottom > x.r.top);
  const issues = [];
  const where = inside ? ' (inside)' : '';
  const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j], ov = inter(a.r, b.r);
    if (ov > 40) issues.push({ level: 'warn', kind: 'overlap', ids: [a.owner, b.owner].filter(Boolean), links: [a.link, b.link].filter(Boolean), msg: `"${a.text}" overlaps "${b.text}" (${Math.round(ov)} px²)${where}` });
  }
  for (const x of items) for (const e of bodies) {
    if (e.id === x.owner) continue;
    const ov = inter(x.r, e.r);
    if (ov > 60) issues.push({ level: 'warn', kind: 'covers', ids: [x.owner, e.id].filter(Boolean), links: x.link ? [x.link] : [], msg: `"${x.text}" covers entity "${e.id}" (${Math.round(ov)} px²) — move one of them or the link label (labelAt)${where}` });
  }
  const card = root.getBoundingClientRect();
  for (const x of items) {
    if (x.r.left < card.left - 1 || x.r.right > card.right + 1 || x.r.top < card.top - 1 || x.r.bottom > card.bottom + 1) issues.push({ level: 'warn', kind: 'clipped', ids: x.owner ? [x.owner] : [], links: x.link ? [x.link] : [], msg: `"${x.text}" sticks out of the stage${where}` });
    if (!x.hudCard) for (const h of hud) if (inter(x.r, h) > 60) { issues.push({ level: 'warn', kind: 'hud', ids: x.owner ? [x.owner] : [], links: x.link ? [x.link] : [], msg: `"${x.text}" is under the HUD/tools/legend${where}` }); break; }
  }
  return issues;
};
// blocked: a visible control that doesn't receive a real click. elementFromPoint is not enough: Chrome
// can answer it with the button while the actual pointer event goes to an overflowing SVG on top, so
// this asks Playwright for a trial click, which checks the element that really gets the event.
const CONTROLS = { main: '#replay, #pause, #expand, #back, #next, #theme-btn', inside: '#inspect-close, [data-ins-go]' };
async function blocked(page, inside) {
  const issues = [], where = inside ? ' (inside)' : '', all = page.locator(inside ? CONTROLS.inside : CONTROLS.main);
  // one round trip for visibility/enabled (Playwright's rules: a box, not hidden, not disabled), then trial clicks
  const live = await all.evaluateAll((els) => els.map((b, i) => (b.checkVisibility({ visibilityProperty: true }) && b.getClientRects().length && !b.disabled ? i : -1)).filter((i) => i >= 0));
  for (const i of live) {
    const loc = all.nth(i);
    try { await loc.click({ trial: true, timeout: 1500 }); }
    catch (e) {
      const by = /<(\w+)[^>]*?(?:class="([^"]*)")?[^>]*>[^\n]*intercepts pointer events/.exec(e.message);
      const name = await loc.evaluate((b) => (b.id ? '#' + b.id : b.getAttribute('aria-label') || b.textContent.trim().slice(0, 30)));
      issues.push({ level: 'error', kind: 'blocked', msg: `control ${name} doesn't receive clicks${by ? ` — <${by[1]} class="${by[2] || ''}"> is on top` : ''}${where}` });
    }
  }
  return issues;
}

// Waits on the page's own state instead of fixed sleeps: the target route (or the open inside view), then
// the scene transition is jumped to its last frame with __isx.finish() (the engine's own reduced-motion
// path: same final frame, no ~1 s of real-time tweening per capture), then the fonts. Pages built before
// __isx.finish existed fall back to waiting for the transition. Before each shot, settled() also waits for
// what the audit measures while it moves: HUD chips (JS, up to 900 ms); finite CSS animations of the page
// chrome (fresh-in, ins-in, chip-in…) are finished on the spot.
const T = 15000;
const reach = (page, lessonId, step) => page.waitForFunction(([l, n]) => {
  const s = window.__isx?.state; return s && s.lessonId === l && s.step === n && !s.inside && (window.__isx.finish ? (window.__isx.finish(), true) : !s.animating);
}, [lessonId, step], { timeout: T }).then(() => page.evaluate(() => document.fonts.ready.then(() => true)), () => false);
const insideReady = (page) => page.waitForFunction(() => {
  const s = window.__isx?.state.inside; return s && s.ready && !document.querySelector('#inspect').hidden && (window.__isx.finish ? (window.__isx.finish(), true) : !s.animating);
}, null, { timeout: T }).then(() => true, () => false);
const settled = (page) => page.waitForFunction(() => {
  // page chrome only: the SVG's packet effects fire all the time while traffic runs and are not measured
  for (const a of document.getAnimations()) if (a.playState === 'running' && !(a.effect?.target instanceof SVGElement) && a.effect?.getComputedTiming().iterations !== Infinity) a.finish();
  return [...document.querySelectorAll('#hud .chip')].every((c) => !c.style.width);
}, null, { timeout: T }).catch(() => {});
const fail = (where, reason) => { report.failures.push({ ...where, reason }); process.stdout.write('✗'); };
let selected = 0, insideShots = 0;

// Each viewport × theme is its own browser context, so they run side by side (the per-step waits overlap).
async function shoot(vp, theme) {
  const [w, h, dpr] = VP[vp] || [];
  if (!w) { fail({ viewport: vp, theme }, `unknown viewport (use ${Object.keys(VP).join(', ')} or all)`); return; }
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, reducedMotion: 'no-preference' });
  await ctx.addInitScript(() => { try { for (const k of Object.keys(localStorage)) if (k.endsWith(':theme')) localStorage.removeItem(k); } catch {} });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(`[${vp}/${theme}] ${m.text()}`); });
  page.on('pageerror', (e) => report.consoleErrors.push(`[${vp}/${theme}] ${e.message}`));
  await page.goto(url);
  if (!await page.waitForFunction(() => window.__isx, null, { timeout: T }).then(() => true, () => false)) { fail({ viewport: vp, theme }, 'the page did not boot (window.__isx missing)'); await ctx.close(); return; }
  const seenInside = new Set();
  const course = await page.evaluate(() => ({ lessons: Object.fromEntries(Object.entries(window.__COURSE__.lessons).map(([k, l]) => [k, l.steps.length])), id: window.__COURSE__.meta.id }));
  if (theme === 'dark') await page.evaluate(() => { if (document.documentElement.dataset.theme !== 'dark') document.querySelector('#theme-btn').click(); });
  for (const [lid, n] of Object.entries(course.lessons)) {
    if (opt('--lesson') && opt('--lesson') !== lid) continue;
    for (let s = 1; s <= n; s++) {
      if (opt('--step') && +opt('--step') !== s) continue;
      selected++;
      const where = { lesson: lid, step: s, viewport: vp, theme };
      await page.evaluate((h) => { location.hash = h; }, `#/${lid}/${s}`);
      if (!await reach(page, lid, s - 1)) { fail(where, 'step did not settle in time'); continue; }
      if (!fast) await page.waitForTimeout(trafficWait); // let packets flow so the shot shows traffic
      await settled(page);
      const name = `${lid}-${String(s).padStart(2, '0')}-${vp}-${theme}.png`;
      await page.screenshot({ path: path.join(out, name) });
      const issues = [...await page.evaluate(audit, false), ...await blocked(page, false)].map((x) => ({ ...x, code: x.kind, lesson: lid, step: s, viewport: vp, theme, shot: name }));
      report.issues.push(...issues);
      report.shots.push(name);
      process.stdout.write(`${issues.length ? '!' : '·'}`);
      if (args.includes('--insides')) { // open every drill-down on this step (once per inside per lesson) and shoot it
        const ids = await page.evaluate(() => [...window.__isx.stage.ents.values()].filter((e) => e.cur.inside).map((e) => [e.id, e.cur.inside]));
        for (const [id, key] of ids) {
          if (seenInside.has(`${lid}:${key}`)) continue;
          seenInside.add(`${lid}:${key}`);
          await page.evaluate((h) => { location.hash = h; }, `#/${lid}/${s}/${id}`);
          if (!await insideReady(page)) { fail({ ...where, inside: key }, 'inside view did not open or load in time'); await page.evaluate((h) => { location.hash = h; }, `#/${lid}/${s}`); continue; }
          if (!fast) await page.waitForTimeout(trafficWait);
          await settled(page);
          const iname = `${lid}-${String(s).padStart(2, '0')}-inside-${key}-${vp}-${theme}.png`;
          await page.screenshot({ path: path.join(out, iname) });
          report.shots.push(iname); insideShots++;
          report.issues.push(...[...await page.evaluate(audit, true), ...await blocked(page, true)].map((x) => ({ ...x, code: x.kind, lesson: lid, step: s, inside: key, viewport: vp, theme, shot: iname })));
          await page.keyboard.press('Escape');
          await page.waitForFunction(() => document.querySelector('#inspect').hidden, null, { timeout: T }).catch(() => fail({ ...where, inside: key }, 'inside view did not close with Escape'));
          process.stdout.write('◦');
        }
      }
    }
  }
  await ctx.close();
}
try {
  await Promise.all(vps.flatMap((vp) => themes.map((theme) => shoot(vp, theme))));
} catch (e) {
  report.failures.push({ reason: `crash: ${e.message}` });
} finally {
  await browser.close();
}
if (!selected && !report.failures.length) report.failures.push({ reason: 'no step matched --lesson/--step' });
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log(`\n${report.shots.length} screenshots${args.includes('--insides') ? ` (${insideShots} of inside views)` : ''} → ${path.relative(process.cwd(), out)}/`);
if (args.includes('--insides') && !insideShots && !report.failures.length) console.log('note: --insides found no entity with `inside` in the shot steps — nothing to open');
for (const e of report.consoleErrors) console.log(`console error ${e}`);
for (const f of report.failures) console.log(`failed ${[f.lesson, f.step, f.inside, f.viewport, f.theme].filter((x) => x != null).join(' · ') || 'run'}: ${f.reason}`);
const byShot = {};
for (const i of report.issues) (byShot[i.shot] ||= []).push(`${i.kind}: ${i.msg}`);
for (const [s, l] of Object.entries(byShot)) console.log(`${s}\n  ${[...new Set(l)].join('\n  ')}`);
// Any finding fails the run: a deliverable has zero console errors and zero layout issues.
// --lenient reports them without failing (for exploratory runs).
const failing = report.failures.length + report.consoleErrors.length + (args.includes('--lenient') ? report.issues.filter((i) => i.level === 'error').length : report.issues.length);
if (failing) console.log(`\n✗ ${report.failures.length} failed capture(s), ${report.consoleErrors.length} console error(s), ${report.issues.length} layout issue(s) — fix them and run again`);
else console.log('\n✓ no console errors, no layout issues');
process.exit(failing ? 1 : 0);
