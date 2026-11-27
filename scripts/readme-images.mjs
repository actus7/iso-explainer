// Regenerates the README images from the built gallery pages (1440×900, light unless noted).
//   PLAYWRIGHT_PATH=… node scripts/readme-images.mjs        (run from the repo root after rebuilding docs/)
import path from 'node:path';
import { pathToFileURL } from 'node:url';

let chromium;
for (const spec of ['playwright', 'playwright-core', process.env.PLAYWRIGHT_PATH].filter(Boolean)) { try { ({ chromium } = await import(spec)); break; } catch {} }
let browser;
for (const o of [{}, { channel: 'chrome' }, { channel: 'msedge' }]) { try { browser = await chromium.launch(o); break; } catch {} }

// [image, page, step (1-based, first lesson unless lesson given), options]
const SHOTS = [
  ['arquitetura', 'arquitetura', 1],
  ['catalogo', 'catalogo', 4, { lesson: 'dentro-do-servico' }],
  ['curso', 'curso', 7],
  ['historia', 'historia', 3],
  ['dark', 'arquitetura', 2, { dark: true }],
  ['inside', 'arquitetura', 1, { inside: 'gw' }],
];
for (const [img, page, step, o = {}] of SHOTS) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: o.dark ? 'dark' : 'light' });
  const p = await ctx.newPage();
  await p.goto(pathToFileURL(path.resolve('docs', `${page}.html`)).href);
  await p.waitForTimeout(500);
  const lesson = o.lesson || await p.evaluate(() => Object.keys(window.__COURSE__.lessons)[0]);
  if (o.dark) await p.evaluate(() => { if (document.documentElement.dataset.theme !== 'dark') document.querySelector('#theme-btn').click(); });
  await p.evaluate((h) => { location.hash = h; }, `#/${lesson}/${step}${o.inside ? '/' + o.inside : ''}`);
  await p.waitForFunction(() => window.__isx && !window.__isx.state.animating, null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(2200);
  await p.screenshot({ path: path.join('docs', 'img', `${img}.png`) });
  await ctx.close();
  console.log(`docs/img/${img}.png`);
}
await browser.close();
