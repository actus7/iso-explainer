// Finds a browser driver for snapshot.mjs and the browser scripts, best first:
//   1. the Playwright module next to the project (`playwright`, then `playwright-core`)
//   2. PLAYWRIGHT_PATH (a playwright(-core) entry: path or file:// URL)
//   3. a global Playwright (`npm root -g`), also when it sits inside another global package
//   4. Chrome DevTools directly (lib/cdp.mjs): an installed Chrome/Edge, Node ≥ 22, no Playwright at all
// Browsers for 1–3: CHROME_PATH → Playwright's bundled Chromium → installed Chrome → Edge.
// Returns { browser, method: 'playwright' | 'cdp' } or { error } listing what was tried.
// ISX_BROWSER=cdp skips 1–3, ISX_BROWSER=static skips everything (tests each fallback on purpose).
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { launchCdp } from './cdp.mjs';

const toSpec = (p) => (/^file:|^[a-z@]/i.test(p) && !path.isAbsolute(p) ? p : pathToFileURL(p).href);
const entryOf = (dir) => ['index.mjs', 'index.js'].map((f) => path.join(dir, f)).find((f) => fs.existsSync(f));

// Global installs: <npm root -g>/playwright(-core), or nested one level inside another global package
// (e.g. @playwright/cli/node_modules/playwright).
function globalCandidates() {
  const r = spawnSync('npm', ['root', '-g'], { encoding: 'utf8', shell: process.platform === 'win32' });
  const root = r.status === 0 && r.stdout.trim();
  if (!root || !fs.existsSync(root)) return [];
  const out = [], names = ['playwright', 'playwright-core'];
  const pkgs = fs.readdirSync(root).flatMap((n) => (n.startsWith('@') ? fs.readdirSync(path.join(root, n)).map((m) => path.join(n, m)) : [n]));
  for (const n of names) out.push(path.join(root, n));
  for (const p of pkgs) for (const n of names) out.push(path.join(root, p, 'node_modules', n));
  return out.filter((d) => fs.existsSync(d)).map(entryOf).filter(Boolean);
}

async function playwrightModule() {
  const specs = ['playwright', 'playwright-core', ...(process.env.PLAYWRIGHT_PATH ? [toSpec(process.env.PLAYWRIGHT_PATH)] : [])];
  for (const spec of specs) { try { const m = await import(spec); if (m.chromium) return m.chromium; } catch {} }
  for (const f of globalCandidates()) { try { const m = await import(pathToFileURL(f).href); if (m.chromium) return m.chromium; } catch {} }
  return null;
}

export async function launchChromium({ allowCdp = true } = {}) {
  const tried = [], force = process.env.ISX_BROWSER;
  if (force === 'static') return { error: 'ISX_BROWSER=static: browser drivers skipped' };
  const chromium = force === 'cdp' ? null : await playwrightModule();
  if (chromium) {
    const opts = [{ executablePath: process.env.CHROME_PATH }, {}, { channel: 'chrome' }, { channel: 'msedge' }]
      .filter((o, i) => i > 0 || o.executablePath).map((o) => ({ ...o, args: ['--no-sandbox'] }));
    for (const o of opts) { try { return { browser: await chromium.launch(o), method: 'playwright' }; } catch {} }
    tried.push('Playwright found, but no Chromium/Chrome/Edge launched (npx playwright install chromium, or set CHROME_PATH)');
  } else tried.push(force === 'cdp' ? 'Playwright skipped (ISX_BROWSER=cdp)' : 'no Playwright module (local, PLAYWRIGHT_PATH or global)');
  if (allowCdp) {
    const cdp = await launchCdp();
    if (cdp.browser) return { browser: cdp.browser, method: 'cdp' };
    tried.push(cdp.error);
  }
  return { error: `No browser driver: ${tried.join('; ')}. Install one: npm i -D playwright && npx playwright install chromium` };
}
