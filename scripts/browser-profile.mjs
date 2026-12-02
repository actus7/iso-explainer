#!/usr/bin/env node
// Frame-time profile of the step 1 → 2 transition (and 2 s at rest) for an example, at 1× and 4× CPU.
//   node scripts/browser-profile.mjs [example.json ...]   (default: looks-catalog and orders-architecture)
// Prints the median over 3 runs of p50/p95 frame interval and frames over 33 ms. Compare runs on the same machine.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChromium } from '../skills/iso-explainer/scripts/lib/browser.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'skills', 'iso-explainer');
const names = process.argv.slice(2).length ? process.argv.slice(2) : ['looks-catalog.course.json', 'orders-architecture.docs.json'];
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-prof-'));
const { browser, error } = await launchChromium({ allowCdp: false });
if (!browser) { console.error(error); process.exit(2); }

const pct = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? NaN; };
const median = (a) => pct(a, 0.5);

async function sample(page, transition) {
  return page.evaluate(async (transition) => {
    const lid = window.__isx.state.lessonId, gaps = [];
    const settle = () => new Promise((r) => { const f = () => (window.__isx.state.animating ? requestAnimationFrame(f) : r()); f(); });
    let last = 0, gen = 0;
    const record = () => { const g = ++gen; last = performance.now(); const loop = (t) => { if (g !== gen) return; gaps.push(t - last); last = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop); };
    const stop = () => { gen++; };
    if (!transition) { record(); await new Promise((r) => setTimeout(r, 2000)); stop(); return gaps; }
    while (gaps.length < 100) { // repeat 1 → 2 until there are enough frames inside transitions
      location.hash = `#/${lid}/1`; await settle();
      const start = gaps.length; record();
      location.hash = `#/${lid}/2`;
      await new Promise((r) => setTimeout(r, 50)); await settle(); stop();
      if (gaps.length === start) break;
    }
    return gaps;
  }, transition);
}

try {
  for (const name of names) {
    const html = path.join(tmp, `${name}.html`);
    execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'build.mjs'), path.join(ROOT, 'examples', name), '-o', html], { stdio: 'pipe' });
    for (const rate of [1, 4]) {
      const res = { rest: [], move: [], slow: [] };
      for (let run = 0; run < 3; run++) {
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
        const page = await ctx.newPage();
        const cdp = await ctx.newCDPSession(page);
        await cdp.send('Emulation.setCPUThrottlingRate', { rate });
        await page.goto(pathToFileURL(html).href);
        await page.waitForFunction(() => window.__isx && !window.__isx.state.animating, null, { timeout: 30000 });
        const rest = await sample(page, false), move = await sample(page, true);
        res.rest.push(pct(rest, 0.95)); res.move.push(pct(move, 0.95)); res.slow.push(move.filter((g) => g > 33).length / move.length);
        res.p50 = [...(res.p50 || []), pct(move, 0.5)];
        await ctx.close();
      }
      const f = (x) => (Number.isFinite(x) ? x.toFixed(1) : 'NaN');
      console.log(`${name} ${rate}× CPU · transition p50 ${f(median(res.p50))} ms, p95 ${f(median(res.move))} ms, >33 ms ${(100 * median(res.slow)).toFixed(0)}% · rest p95 ${f(median(res.rest))} ms`);
    }
  }
} finally {
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
