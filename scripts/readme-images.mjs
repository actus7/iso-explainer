// Regenerates the README and gallery images from the built English gallery pages (1440×900, light).
//   PLAYWRIGHT_PATH=… node scripts/readme-images.mjs        (run from the repo root after rebuilding docs/)
// Writes docs/img/<name>.png for the README and docs/img/<name>.webp (960×600) for the gallery plates.
// The pt-BR README keeps its own Portuguese images (arquitetura.png, curso.png…), made from docs/pt-BR/.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { launchChromium } from '../skills/iso-explainer/scripts/lib/browser.mjs';

const { browser, error } = await launchChromium({ allowCdp: false });
if (!browser) { console.error(error); process.exit(2); }

// [image, page, step (1-based, first lesson unless lesson given), options]
const SHOTS = [
  ['architecture', 'architecture', 1, { webp: true }],
  ['catalog', 'catalog', 4, { lesson: 'inside-a-service', webp: true }],
  ['course', 'course', 7, { webp: true }],
  ['story', 'story', 3, { webp: true }],
  ['inside-view', 'architecture', 1, { inside: 'gw' }],
  ['og', 'architecture', 1, { og: true }], // link preview: 1200×630 JPEG, header trimmed off
];
// Re-encodes a PNG in the page: optional crop of the source, then scaled to w×h.
const encode = (p, png, { w, h, type, quality, crop = [0, 0, 1440, 900] }) => p.evaluate(async ([src, w, h, type, quality, crop]) => {
  const im = new Image(); im.src = src; await im.decode();
  const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
  c.getContext('2d').drawImage(im, ...crop, 0, 0, w, h);
  return c.toDataURL(type, quality).split(',')[1];
}, [`data:image/png;base64,${png.toString('base64')}`, w, h, type, quality, crop]).then((b64) => Buffer.from(b64, 'base64'));
for (const [img, page, step, o = {}] of SHOTS) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light' });
  const p = await ctx.newPage();
  await p.goto(pathToFileURL(path.resolve('docs', `${page}.html`)).href);
  await p.waitForFunction(() => window.__isx, null, { timeout: 15000 });
  const lesson = o.lesson || await p.evaluate(() => Object.keys(window.__COURSE__.lessons)[0]);
  await p.evaluate((h) => { location.hash = h; }, `#/${lesson}/${step}${o.inside ? '/' + o.inside : ''}`);
  await p.waitForFunction(() => window.__isx && !window.__isx.state.animating && (!window.__isx.state.inside || window.__isx.state.inside.ready), null, { timeout: 15000 }).catch(() => {});
  await p.waitForTimeout(2200); // let packets flow so the picture shows traffic
  const png = await p.screenshot();
  const out = (ext) => path.join('docs', 'img', `${img}.${ext}`);
  // the browser encodes WebP/JPEG itself, so no image library is needed
  if (o.og) fs.writeFileSync(out('jpg'), await encode(p, png, { w: 1200, h: 630, type: 'image/jpeg', quality: 0.86, crop: [0, 60, 1440, 756] }));
  else fs.writeFileSync(out('png'), png);
  if (o.webp) fs.writeFileSync(out('webp'), await encode(p, png, { w: 960, h: 600, type: 'image/webp', quality: 0.8 })); // gallery plates
  await ctx.close();
  console.log(`docs/img/${img}.${o.og ? 'jpg' : 'png'}${o.webp ? ' + .webp' : ''}`);
}
await browser.close();
