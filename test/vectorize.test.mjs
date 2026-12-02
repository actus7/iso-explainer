// vectorize: each method in turn, the result always through the art sanitizer, a clear failure when none works.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const PKG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'iso-explainer.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-vec-'));
const png = path.join(tmp, 'logo.png');
fs.writeFileSync(png, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'));
const cli = (args, env) => new Promise((resolve) => {
  const p = spawn(process.execPath, [CLI, 'vectorize', ...args], { env: { ...process.env, ISX_VECTORIZE_URL: '', ...env } });
  let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
  p.on('close', (status) => resolve({ status, out }));
});

test('an OpenAI-compatible endpoint (Unlimited-SVG) is used first; its SVG is sanitized before it is written', async () => {
  let body = null;
  const server = http.createServer((req, res) => {
    let b = ''; req.on('data', (d) => { b += d; });
    req.on('end', () => {
      body = JSON.parse(b);
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ choices: [{ message: { content: 'Here:\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><script>alert(1)</script><rect width="20" height="20" fill="#635bff" onclick="x()"/></svg>' } }] }));
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const out = path.join(tmp, 'art', 'logo.svg');
  const r = await cli([png, '-o', out], { ISX_VECTORIZE_URL: `http://127.0.0.1:${server.address().port}/v1/chat/completions`, ISX_VECTORIZE: 'url' });
  server.close();
  assert.equal(r.status, 0, r.out);
  assert.match(r.out, /url/);
  assert.equal(body.temperature, 0.2);
  assert.match(body.messages[0].content[0].image_url.url, /^data:image\/png;base64,/);
  const svg = fs.readFileSync(out, 'utf8');
  assert.match(svg, /viewBox="0 0 20 20"/);
  assert.match(svg, /#635BFF/);
  assert.ok(!/script|onclick/.test(svg), svg);
});

test('with no method available it says what to install, exit 2', async () => {
  const r = await cli([png, '-o', path.join(tmp, 'none.svg')], { ISX_VECTORIZE: 'url' });
  assert.equal(r.status, 2, r.out);
  assert.match(r.out, /ISX_VECTORIZE_URL|vtracer|potrace/);
  assert.ok(!fs.existsSync(path.join(tmp, 'none.svg')));
});

test('a file that is not an image is refused', async () => {
  const r = await cli([path.join(tmp, 'x.gif')], {});
  assert.equal(r.status, 2);
  assert.match(r.out, /not a PNG/);
});

test('make vectorizes PNG course art and points the course at the SVG', async () => {
  const server = http.createServer((req, res) => { req.resume(); req.on('end', () => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ choices: [{ message: { content: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 20"><rect width="40" height="20" fill="#0A2540"/></svg>' } }] })); }); });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const root = path.join(tmp, 'proj'), dir = path.join(root, '.iso-explainer', 'demo');
  fs.mkdirSync(path.join(dir, 'art'), { recursive: true });
  fs.copyFileSync(png, path.join(dir, 'art', 'acme.png'));
  const c = JSON.parse(fs.readFileSync(path.join(PKG, 'skills', 'iso-explainer', 'assets', 'templates', 'starter.course.json'), 'utf8'));
  c.meta.id = 'demo'; c.art = { acme: './art/acme.png' };
  const L = c.lessons[0] || Object.values(c.lessons)[0];
  Object.assign(L.defs.entities.ship, { art: 'acme' }); delete L.defs.entities.ship.look;
  fs.writeFileSync(path.join(dir, 'course.json'), JSON.stringify(c, null, 2));
  const r = await new Promise((resolve) => {
    const p = spawn(process.execPath, [CLI, 'make', path.join(dir, 'course.json'), '--no-audit', '--git', 'ignore'], { cwd: root, env: { ...process.env, ISX_VECTORIZE: 'url', ISX_VECTORIZE_URL: `http://127.0.0.1:${server.address().port}/v1/chat/completions` } });
    let out = ''; p.stdout.on('data', (d) => { out += d; }); p.stderr.on('data', (d) => { out += d; });
    p.on('close', (status) => resolve({ status, out }));
  });
  server.close();
  const rep = JSON.parse(fs.readFileSync(path.join(dir, 'make-report.json'), 'utf8'));
  assert.equal(rep.status, 'ok', r.out);
  assert.ok(rep.fixes.some((f) => f.code === 'art' && /acme\.png → \.\/art\/acme\.svg/.test(f.fix)));
  assert.equal(JSON.parse(fs.readFileSync(path.join(dir, 'course.json'), 'utf8')).art.acme, './art/acme.svg');
  assert.match(fs.readFileSync(path.join(dir, 'index.html'), 'utf8'), /#0A2540/);
});
