// Finds Playwright and a Chromium for snapshot.mjs and the browser tests.
// Order: CHROME_PATH → Playwright's bundled Chromium → installed Chrome → Edge (any OS).
// PLAYWRIGHT_PATH may point at a playwright(-core) entry when it is not resolvable from here.
export async function launchChromium() {
  let chromium;
  for (const spec of ['playwright', 'playwright-core', ...(process.env.PLAYWRIGHT_PATH ? [process.env.PLAYWRIGHT_PATH] : [])]) {
    try { ({ chromium } = await import(spec)); break; } catch {}
  }
  if (!chromium) return { error: 'Playwright not found. Install it: npm i -D playwright && npx playwright install chromium' };
  const opts = [{ executablePath: process.env.CHROME_PATH }, {}, { channel: 'chrome' }, { channel: 'msedge' }]
    .filter((o, i) => i > 0 || o.executablePath).map((o) => ({ ...o, args: ['--no-sandbox'] }));
  for (const o of opts) { try { return { browser: await chromium.launch(o) }; } catch {} }
  return { error: 'No Chromium found. Run: npx playwright install chromium (or set CHROME_PATH).' };
}
