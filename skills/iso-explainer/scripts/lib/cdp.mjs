// A tiny Playwright-shaped driver over the Chrome DevTools Protocol, for when the Playwright module is not
// installed: launches an installed Chrome/Edge headless and speaks CDP through Node's global WebSocket
// (Node ≥ 22). It covers exactly what snapshot.mjs and scripts/browser-smoke.mjs call: contexts with a
// viewport, init scripts, goto, evaluate, waitForFunction, screenshot, keys, clicks and a locator with
// evaluateAll/nth/click({ trial })/count.
// ponytail: trial clicks hit-test with elementFromPoint (Playwright checks the real event target); good
// enough for the "something is painted over the button" audit, not a general automation library.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const CANDIDATES = {
  win32: [
    ['PROGRAMFILES', 'Google/Chrome/Application/chrome.exe'], ['PROGRAMFILES(X86)', 'Google/Chrome/Application/chrome.exe'],
    ['LOCALAPPDATA', 'Google/Chrome/Application/chrome.exe'], ['PROGRAMFILES(X86)', 'Microsoft/Edge/Application/msedge.exe'],
    ['PROGRAMFILES', 'Microsoft/Edge/Application/msedge.exe'],
  ],
  darwin: ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Chromium.app/Contents/MacOS/Chromium', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge'],
  linux: ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge', 'microsoft-edge-stable'],
};

export function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  if (process.platform === 'win32') {
    for (const [env, rel] of CANDIDATES.win32) { const p = process.env[env] && path.join(process.env[env], rel); if (p && fs.existsSync(p)) return p; }
    return null;
  }
  for (const c of CANDIDATES[process.platform] || CANDIDATES.linux) {
    if (c.startsWith('/')) { if (fs.existsSync(c)) return c; continue; }
    const r = spawnSync('which', [c], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim();
  }
  return null;
}

const KEYS = { Escape: 27, ArrowRight: 39, ArrowLeft: 37, Enter: 13, ' ': 32, r: 82 };
const call = (fn, arg) => `(${typeof fn === 'function' ? fn.toString() : `() => (${fn})`})(${arg === undefined ? '' : JSON.stringify(arg)})`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SEND_TIMEOUT = 60000; // one protocol call; page waits have their own timeouts

class Connection {
  constructor(ws) {
    this.ws = ws; this.id = 0; this.pending = new Map(); this.handlers = new Map();
    ws.addEventListener('message', (ev) => {
      const m = JSON.parse(ev.data);
      if (m.id && this.pending.has(m.id)) {
        const { resolve, reject } = this.pending.get(m.id); this.pending.delete(m.id);
        if (m.error) reject(new Error(m.error.message)); else resolve(m.result);
      } else if (m.method) for (const h of this.handlers.get(`${m.sessionId || ''}|${m.method}`) || []) h(m.params);
    });
    // Chrome gone mid-audit: fail every pending call instead of waiting forever
    ws.addEventListener('close', () => { for (const { reject } of this.pending.values()) reject(new Error('the browser closed the DevTools connection')); this.pending.clear(); this.closed = true; });
  }
  send(method, params = {}, sessionId) {
    if (this.closed) return Promise.reject(new Error('the browser closed the DevTools connection'));
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const t = setTimeout(() => { this.pending.delete(id); reject(new Error(`DevTools ${method} timed out after ${SEND_TIMEOUT / 1000} s`)); }, SEND_TIMEOUT);
      this.pending.set(id, { resolve: (v) => { clearTimeout(t); resolve(v); }, reject: (e) => { clearTimeout(t); reject(e); } });
      this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    });
  }
  on(sessionId, method, h) { const k = `${sessionId || ''}|${method}`; this.handlers.set(k, [...(this.handlers.get(k) || []), h]); }
}

class Page {
  constructor(conn, sessionId, opts) {
    this.c = conn; this.s = sessionId; this.opts = opts; this.listeners = { console: [], pageerror: [] };
    this.keyboard = { press: (key) => this.press(key) };
    conn.on(sessionId, 'Runtime.consoleAPICalled', (p) => {
      const text = p.args.map((a) => a.value ?? a.description ?? '').join(' ');
      for (const h of this.listeners.console) h({ type: () => (p.type === 'error' ? 'error' : p.type), text: () => text });
    });
    conn.on(sessionId, 'Runtime.exceptionThrown', (p) => {
      const message = p.exceptionDetails.exception?.description || p.exceptionDetails.text;
      for (const h of this.listeners.pageerror) h({ message });
    });
  }
  send(method, params) { return this.c.send(method, params, this.s); }
  async init(scripts) {
    const { viewport = { width: 1280, height: 800 }, deviceScaleFactor = 1, reducedMotion = 'no-preference', colorScheme = 'light', offline } = this.opts;
    await Promise.all([this.send('Page.enable'), this.send('Runtime.enable'), this.send('Network.enable')]);
    await this.send('Emulation.setDeviceMetricsOverride', { width: viewport.width, height: viewport.height, deviceScaleFactor, mobile: false });
    // Playwright's defaults: light scheme, motion allowed, a focused page (no background throttling)
    await this.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reducedMotion }, { name: 'prefers-color-scheme', value: colorScheme }] });
    await this.send('Emulation.setFocusEmulationEnabled', { enabled: true });
    if (offline) await this.send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    for (const source of scripts) await this.send('Page.addScriptToEvaluateOnNewDocument', { source });
  }
  on(ev, h) { (this.listeners[ev] ||= []).push(h); }
  async goto(url) {
    const loaded = new Promise((r) => this.c.on(this.s, 'Page.loadEventFired', r));
    await this.send('Page.navigate', { url });
    await Promise.race([loaded, sleep(30000)]);
  }
  async evaluate(fn, arg) {
    const r = await this.send('Runtime.evaluate', { expression: call(fn, arg), awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  }
  async waitForFunction(fn, arg, { timeout = 30000 } = {}) {
    const end = Date.now() + timeout;
    for (;;) {
      try { if (await this.evaluate(fn, arg ?? undefined)) return true; } catch {}
      if (Date.now() > end) throw new Error(`waitForFunction timed out after ${timeout} ms`);
      await sleep(40);
    }
  }
  waitForTimeout(ms) { return sleep(ms); }
  async screenshot({ path: file }) {
    await this.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); // a painted frame, as Playwright waits for
    const { data } = await this.send('Page.captureScreenshot', { format: 'png' });
    fs.writeFileSync(file, Buffer.from(data, 'base64'));
  }
  async press(key) {
    const code = KEYS[key] ?? key.toUpperCase().charCodeAt(0);
    const text = key.length === 1 ? key : undefined;
    await this.send('Input.dispatchKeyEvent', { type: 'keyDown', key, windowsVirtualKeyCode: code, ...(text ? { text } : {}) });
    await this.send('Input.dispatchKeyEvent', { type: 'keyUp', key, windowsVirtualKeyCode: code });
  }
  async clickAt(sel, i, trial) {
    const hit = await this.evaluate(([s, n]) => {
      const el = document.querySelectorAll(s)[n];
      if (!el) return { missing: true };
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, top = document.elementFromPoint(x, y);
      return { x, y, ok: !!top && (top === el || el.contains(top)), tag: top?.tagName.toLowerCase(), cls: top?.getAttribute('class') || '' };
    }, [sel, i]);
    if (hit.missing) throw new Error(`no element for ${sel}`);
    if (!hit.ok) throw new Error(`<${hit.tag} class="${hit.cls}"> intercepts pointer events`);
    if (trial) return;
    for (const type of ['mousePressed', 'mouseReleased']) await this.send('Input.dispatchMouseEvent', { type, x: hit.x, y: hit.y, button: 'left', clickCount: 1 });
  }
  click(sel) { return this.clickAt(sel, 0, false); }
  locator(sel) {
    const nth = (i) => ({
      click: ({ trial = false } = {}) => this.clickAt(sel, i, trial),
      evaluate: (fn) => this.evaluate(`(${fn})(document.querySelectorAll(${JSON.stringify(sel)})[${i}])`),
    });
    return {
      evaluateAll: (fn) => this.evaluate(`(${fn})([...document.querySelectorAll(${JSON.stringify(sel)})])`),
      count: () => this.evaluate(`document.querySelectorAll(${JSON.stringify(sel)}).length`),
      nth,
    };
  }
}

class Context {
  constructor(conn, id, opts) { this.c = conn; this.id = id; this.opts = opts; this.scripts = []; this.targets = []; }
  async addInitScript(fn) { this.scripts.push(typeof fn === 'function' ? `(${fn})()` : String(fn)); }
  async newPage() {
    const { targetId } = await this.c.send('Target.createTarget', { url: 'about:blank', browserContextId: this.id });
    const { sessionId } = await this.c.send('Target.attachToTarget', { targetId, flatten: true });
    this.targets.push(targetId);
    const page = new Page(this.c, sessionId, this.opts);
    await page.init(this.scripts);
    return page;
  }
  async close() { await this.c.send('Target.disposeBrowserContext', { browserContextId: this.id }).catch(() => {}); }
}

// Returns { browser } with a Playwright-like newContext/close, or { error }.
export async function launchCdp() {
  if (typeof WebSocket !== 'function') return { error: `Node ${process.versions.node} has no global WebSocket (needs Node ≥ 22) for the Chrome DevTools fallback` };
  const exe = findChrome();
  if (!exe) return { error: 'no Chrome/Edge found for the DevTools fallback (set CHROME_PATH)' };
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-cdp-'));
  const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const url = await new Promise((resolve) => {
    let buf = '';
    const t = setTimeout(() => resolve(null), 20000);
    proc.stderr.on('data', (d) => { buf += d; const m = /DevTools listening on (ws:\/\/\S+)/.exec(buf); if (m) { clearTimeout(t); resolve(m[1]); } });
    proc.on('exit', () => { clearTimeout(t); resolve(null); });
  });
  if (!url) { proc.kill(); return { error: `${path.basename(exe)} did not open a DevTools endpoint` }; }
  const ws = new WebSocket(url);
  await new Promise((resolve, reject) => { ws.addEventListener('open', resolve, { once: true }); ws.addEventListener('error', reject, { once: true }); });
  const conn = new Connection(ws);
  const browser = {
    async newContext(opts = {}) { const { browserContextId } = await conn.send('Target.createBrowserContext'); return new Context(conn, browserContextId, opts); },
    async close() {
      await conn.send('Browser.close').catch(() => {});
      ws.close();
      await new Promise((r) => { if (proc.exitCode != null) r(); else { proc.once('exit', r); setTimeout(r, 3000); } });
      try { fs.rmSync(profile, { recursive: true, force: true }); } catch {} // ponytail: Chrome may hold files a moment on Windows
    },
  };
  return { browser, exe };
}
