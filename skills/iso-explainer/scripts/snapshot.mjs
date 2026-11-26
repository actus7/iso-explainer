#!/usr/bin/env node
// Visual QA: screenshot every step of a built course and audit the layout.
//   node scripts/snapshot.mjs dist/index.html [--out shots] [--lesson id] [--step n]
//        [--viewport desktop|tablet|mobile|all] [--theme light|dark|both] [--wait 2700]
// Writes PNGs + report.json. Exit 1 if there are console errors (layout issues are warnings).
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
const file = args.find((a, i) => !a.startsWith('-') && !args[i - 1]?.startsWith('--') && args[i - 1] !== '-o');
if (!file) { console.error('usage: node scripts/snapshot.mjs <built.html> [--out dir] [--lesson id] [--step n] [--viewport desktop|tablet|mobile|all] [--theme light|dark|both]'); process.exit(2); }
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

// In-page audit: pills/labels that overlap each other, and things clipped by the stage edges.
const audit = () => {
  const stage = document.querySelector('#canvas').getBoundingClientRect();
  const hud = [...document.querySelectorAll('#hud .chip, .stage__tools .tool:not([hidden]), #legend span')].map((n) => n.getBoundingClientRect());
  const items = [...document.querySelectorAll('.layer-over > g, .layer-hud > g')]
    .flatMap((g) => [...g.querySelectorAll('.pill'), ...(g.closest('.layer-hud') ? [g] : [])])
    .map((n) => ({ r: n.getBoundingClientRect(), text: n.textContent.trim().slice(0, 40), op: +getComputedStyle(n.closest('g[style], g') || n).opacity }))
    .filter((x) => x.r.width > 2 && x.r.height > 2);
  const issues = [];
  const inter = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j], ov = inter(a.r, b.r);
    if (ov > 40) issues.push({ level: 'warn', kind: 'overlap', msg: `"${a.text}" overlaps "${b.text}" (${Math.round(ov)} px²)` });
  }
  const card = document.querySelector('#stage').getBoundingClientRect();
  for (const x of items) {
    if (x.r.left < card.left - 1 || x.r.right > card.right + 1 || x.r.top < card.top - 1 || x.r.bottom > card.bottom + 1) issues.push({ level: 'warn', kind: 'clipped', msg: `"${x.text}" sticks out of the stage` });
    for (const h of hud) if (inter(x.r, h) > 60) { issues.push({ level: 'warn', kind: 'hud', msg: `"${x.text}" is under the HUD/tools/legend` }); break; }
  }
  void stage;
  return issues;
};

for (const vp of vps) for (const theme of themes) {
  const [w, h, dpr] = VP[vp];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, reducedMotion: 'no-preference' });
  await ctx.addInitScript((th) => { try { for (const k of Object.keys(localStorage)) if (k.endsWith(':theme')) localStorage.removeItem(k); } catch {} void th; }, theme);
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') report.consoleErrors.push(`[${vp}/${theme}] ${m.text()}`); });
  page.on('pageerror', (e) => report.consoleErrors.push(`[${vp}/${theme}] ${e.message}`));
  await page.goto(url);
  await page.waitForTimeout(400);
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
      const issues = (await page.evaluate(audit)).map((x) => ({ ...x, shot: name }));
      report.issues.push(...issues);
      report.shots.push(name);
      process.stdout.write(`${issues.length ? '!' : '·'}`);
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
process.exit(report.consoleErrors.length ? 1 : 0);
