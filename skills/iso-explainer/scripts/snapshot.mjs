#!/usr/bin/env node
// Visual QA: screenshot every step of a built course and audit the layout.
//   node scripts/snapshot.mjs dist/index.html [--out shots] [--lesson id] [--step n]
//        [--viewport desktop|tablet|mobile|all] [--theme light|dark|both] [--wait 2700] [--insides]
// --insides also opens every drill-down (once per inside per lesson) and shoots it.
// Writes PNGs + report.json. Exit 1 on console errors or any layout issue (overlap, covers, clipped, hud,
// blocked); --lenient fails only on errors (console, blocked controls).
// Needs Playwright + a Chromium (npm i -D playwright && npx playwright install chromium),
// or an installed Chrome/Edge, or set CHROME_PATH.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

let chromium;
for (const spec of ['playwright', 'playwright-core', ...(process.env.PLAYWRIGHT_PATH ? [process.env.PLAYWRIGHT_PATH] : [])]) {
  try { ({ chromium } = await import(spec)); break; } catch {}
}
if (!chromium) { console.error('Playwright not found. Install it: npm i -D playwright && npx playwright install chromium'); process.exit(2); }

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const BOOL = new Set(['--insides', '--lenient']); // flags without a value
const file = args.find((a, i) => !a.startsWith('-') && !(args[i - 1]?.startsWith('-') && !BOOL.has(args[i - 1])));
if (!file) { console.error('usage: node scripts/snapshot.mjs <built.html> [--out dir] [--lesson id] [--step n] [--viewport desktop|tablet|mobile|all] [--theme light|dark|both] [--insides] [--lenient] [--wait ms]'); process.exit(2); }
const out = path.resolve(opt('--out', 'shots'));
const wait = +opt('--wait', 2700);
const VP = { desktop: [1440, 900, 1], tablet: [1024, 768, 1], mobile: [390, 844, 2] };
const vps = opt('--viewport', 'desktop') === 'all' ? Object.keys(VP) : [opt('--viewport', 'desktop')];
const themes = opt('--theme', 'light') === 'both' ? ['light', 'dark'] : [opt('--theme', 'light')];
fs.mkdirSync(out, { recursive: true });

// Browser: CHROME_PATH → Playwright's bundled Chromium → installed Chrome/Edge (any OS).
const launchOpts = [{ executablePath: process.env.CHROME_PATH }, {}, { channel: 'chrome' }, { channel: 'msedge' }]
  .filter((o, i) => i > 0 || o.executablePath).map((o) => ({ ...o, args: ['--no-sandbox'] }));
let browser;
for (const o of launchOpts) { try { browser = await chromium.launch(o); break; } catch {} }
if (!browser) { console.error('No Chromium found. Run: npx playwright install chromium (or set CHROME_PATH).'); process.exit(2); }
const url = pathToFileURL(path.resolve(file)).href;
const report = { shots: [], consoleErrors: [], issues: [] };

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
    .map((n) => ({ r: n.getBoundingClientRect(), text: n.textContent.trim().slice(0, 40), owner: n.closest('g[data-id]')?.dataset.id || null, hudCard: !!n.closest('.layer-hud') }))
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
    if (ov > 40) issues.push({ level: 'warn', kind: 'overlap', msg: `"${a.text}" overlaps "${b.text}" (${Math.round(ov)} px²)${where}` });
  }
  for (const x of items) for (const e of bodies) {
    if (e.id === x.owner) continue;
    const ov = inter(x.r, e.r);
    if (ov > 60) issues.push({ level: 'warn', kind: 'covers', msg: `"${x.text}" covers entity "${e.id}" (${Math.round(ov)} px²) — move one of them or the link label (labelAt)${where}` });
  }
  const card = root.getBoundingClientRect();
  for (const x of items) {
    if (x.r.left < card.left - 1 || x.r.right > card.right + 1 || x.r.top < card.top - 1 || x.r.bottom > card.bottom + 1) issues.push({ level: 'warn', kind: 'clipped', msg: `"${x.text}" sticks out of the stage${where}` });
    if (!x.hudCard) for (const h of hud) if (inter(x.r, h) > 60) { issues.push({ level: 'warn', kind: 'hud', msg: `"${x.text}" is under the HUD/tools/legend${where}` }); break; }
  }
  return issues;
};
// blocked: a visible control that doesn't receive a real click. elementFromPoint is not enough: Chrome
// can answer it with the button while the actual pointer event goes to an overflowing SVG on top, so
// this asks Playwright for a trial click, which checks the element that really gets the event.
const CONTROLS = { main: '#replay, #pause, #expand, #back, #next, #theme-btn', inside: '#inspect-close, [data-ins-go]' };
async function blocked(page, inside) {
  const issues = [], where = inside ? ' (inside)' : '';
  for (const loc of await page.locator(inside ? CONTROLS.inside : CONTROLS.main).all()) {
    if (!(await loc.isVisible()) || !(await loc.isEnabled())) continue;
    try { await loc.click({ trial: true, timeout: 1500 }); }
    catch (e) {
      const by = /<(\w+)[^>]*?(?:class="([^"]*)")?[^>]*>[^\n]*intercepts pointer events/.exec(e.message);
      const name = await loc.evaluate((b) => (b.id ? '#' + b.id : b.getAttribute('aria-label') || b.textContent.trim().slice(0, 30)));
      issues.push({ level: 'error', kind: 'blocked', msg: `control ${name} doesn't receive clicks${by ? ` — <${by[1]} class="${by[2] || ''}"> is on top` : ''}${where}` });
    }
  }
  return issues;
}

for (const vp of vps) for (const theme of themes) {
  const [w, h, dpr] = VP[vp];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, reducedMotion: 'no-preference' });
  await ctx.addInitScript((th) => { try { for (const k of Object.keys(localStorage)) if (k.endsWith(':theme')) localStorage.removeItem(k); } catch {} void th; }, theme);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(`[${vp}/${theme}] ${m.text()}`); });
  page.on('pageerror', (e) => report.consoleErrors.push(`[${vp}/${theme}] ${e.message}`));
  await page.goto(url);
  await page.waitForTimeout(400);
  const seenInside = new Set();
  const course = await page.evaluate(() => ({ lessons: Object.fromEntries(Object.entries(window.__COURSE__.lessons).map(([k, l]) => [k, l.steps.length])), id: window.__COURSE__.meta.id }));
  if (theme === 'dark') await page.evaluate(() => { if (document.documentElement.dataset.theme !== 'dark') document.querySelector('#theme-btn').click(); });
  for (const [lid, n] of Object.entries(course.lessons)) {
    if (opt('--lesson') && opt('--lesson') !== lid) continue;
    for (let s = 1; s <= n; s++) {
      if (opt('--step') && +opt('--step') !== s) continue;
      await page.evaluate((h) => { location.hash = h; }, `#/${lid}/${s}`);
      await page.waitForTimeout(250);
      await page.waitForFunction(() => window.__isx && !window.__isx.state.animating, null, { timeout: 15000 }).catch(() => {});
      await page.waitForTimeout(Math.max(600, wait - 2000)); // let packets flow so the shot shows traffic
      const name = `${lid}-${String(s).padStart(2, '0')}-${vp}-${theme}.png`;
      await page.screenshot({ path: path.join(out, name) });
      const issues = [...await page.evaluate(audit, false), ...await blocked(page, false)].map((x) => ({ ...x, shot: name }));
      report.issues.push(...issues);
      report.shots.push(name);
      process.stdout.write(`${issues.length ? '!' : '·'}`);
      if (args.includes('--insides')) { // open every drill-down on this step (once per inside per lesson) and shoot it
        const ids = await page.evaluate(() => [...window.__isx.stage.ents.values()].filter((e) => e.cur.inside).map((e) => [e.id, e.cur.inside]));
        for (const [id, key] of ids) {
          if (seenInside.has(`${lid}:${key}`)) continue;
          seenInside.add(`${lid}:${key}`);
          await page.evaluate((h) => { location.hash = h; }, `#/${lid}/${s}/${id}`);
          await page.waitForFunction(() => !document.querySelector('#inspect').hidden, null, { timeout: 5000 }).catch(() => {});
          await page.waitForTimeout(Math.max(1200, wait - 1000));
          const iname = `${lid}-${String(s).padStart(2, '0')}-inside-${key}-${vp}-${theme}.png`;
          await page.screenshot({ path: path.join(out, iname) });
          report.shots.push(iname);
          report.issues.push(...[...await page.evaluate(audit, true), ...await blocked(page, true)].map((x) => ({ ...x, shot: iname })));
          await page.keyboard.press('Escape');
          await page.waitForTimeout(300);
          process.stdout.write('◦');
        }
      }
    }
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
console.log(`\n${report.shots.length} screenshots → ${path.relative(process.cwd(), out)}/`);
for (const e of report.consoleErrors) console.log(`console error ${e}`);
const byShot = {};
for (const i of report.issues) (byShot[i.shot] ||= []).push(`${i.kind}: ${i.msg}`);
for (const [s, l] of Object.entries(byShot)) console.log(`${s}\n  ${[...new Set(l)].join('\n  ')}`);
// Any finding fails the run: a deliverable has zero console errors and zero layout issues.
// --lenient reports them without failing (for exploratory runs).
const failing = report.consoleErrors.length + (args.includes('--lenient') ? report.issues.filter((i) => i.level === 'error').length : report.issues.length);
if (failing) console.log(`\n✗ ${report.consoleErrors.length} console error(s), ${report.issues.length} layout issue(s) — fix them and run again`);
else console.log('\n✓ no console errors, no layout issues');
process.exit(failing ? 1 : 0);
