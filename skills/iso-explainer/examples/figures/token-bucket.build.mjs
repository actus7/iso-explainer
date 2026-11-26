#!/usr/bin/env node
// Figure: rate limit by token bucket, drawn as a coin-tube dispenser on a bench.
//   node examples/figures/token-bucket.build.mjs   → examples/figures/token-bucket.html
// The object is the explanation: the glass tube is the bucket (capacity 10 coins), the dispenser on the
// column refills one coin at the refill rate, each request on the rail spends one coin at the
// turnstile; with the tube empty the request is turned aside into the 429 tray.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { figurePage, kit as K, paint as C } from '../../assets/figure/figure.mjs';

const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'token-bucket.html');
const VIEW = [640, 360];
const BASE = { x: -120, y: -54, w: 240, d: 108, r: 10 };
const P = K.fitProjection(K.boxCorners(BASE, -5, 112), VIEW[0], VIEW[1], { pad: 14 });
const AMBER = { top: '#fee7b8', shade: ['#f0bf6a', '#f4cb80', '#f8d796', '#fbe1ac'] };
const ROSE = C.toneOf({ top: ['#fde4e8', '#f9d0d8'], side: ['#f3bcc7', '#eaa8b6'] });
const GREEN = C.toneOf({ top: ['#e2f2d7', '#d1e9c2'], side: ['#c3e1b2', '#b3d79f'] });
const DARK = C.solidTone('#4A433C');
const TUBE = [0, -30], CAP = 10, COIN = 4.4, Z0 = 10;

const art = [];
// bench: feet, plate, groove, screws, a ruled strip along the front edge, a label plate
for (const [x, y] of K.corners(BASE, 14)) art.push(C.solid(K.cylinder(x, y, 6, -5, 5, P, 18), DARK, { crease: 'mid' }));
art.push(C.solid(K.slabOf(BASE, 0, Z0, P, 8, 1.6), C.NEUTRAL, { crease: 'lo' }) + C.line(K.planOutline(K.insetPlan(BASE, 6), Z0, P), 'lo'));
for (const [x, y] of K.corners(BASE, 9)) art.push(C.screw(P, x, y, Z0));
const strip = { x: -104, y: 40, w: 150, d: 7, r: 1 };
const ticks = K.topTicks(-102, 44, 4, 5, 40.5, Z0 + 1, [2.5, 4.5], P);
art.push(C.solid(K.slabOf(strip, Z0, 1, P, 3), C.solidTone('#f6efe4'), { line: 'mid' }) + C.line(ticks.minor, 'lo') + C.line(ticks.major, 'mid'));
const plate = { x: 64, y: 30, w: 34, d: 16, r: 2 };
art.push(C.solid(K.slabOf(plate, Z0, 1.2, P, 4), C.solidTone('#ebe3d7'), { line: 'mid' }) + C.line([0, 1, 2].map((i) => K.lineOnTop([68, 34.5 + i * 3.6], [92 - i * 6, 34.5 + i * 3.6], Z0 + 1.2, P)).join(''), 'lo'));
// dispenser: column, coin hopper, arm and nozzle over the tube
art.push(C.solid(K.slabOf({ x: -34, y: -48, w: 8, d: 8, r: 1.5 }, Z0, 86, P, 4, 0.6), C.NEUTRAL));
art.push(C.solid(K.slabOf({ x: -42, y: -56, w: 24, d: 24, r: 3 }, Z0 + 86, 14, P, 6, 0.8), AMBER, { crease: 'lo', inner: C.fillPath(K.planOutline({ x: -38, y: -52, w: 16, d: 16, r: 2 }, Z0 + 100, P), '#4A433C', 'mid') }));
// tube: collar, then the coins (live), then glass, rim and level ticks
art.push(C.solid(K.cylinder(...TUBE, 14, Z0, 6, P, 36, 0.8), AMBER, { crease: 'lo' }));
art.push('<g id="coins"></g>');
art.push(C.glass(K.cylinder(...TUBE, 10, Z0 + 6, CAP * COIN + 6, P, 36)));
art.push(C.solid(K.cylinder(...TUBE, 11.6, Z0 + 6 + CAP * COIN + 6, 2.4, P, 36), C.NEUTRAL, { crease: 'faint', inner: C.fillPath(K.ring(...TUBE, 9.6, Z0 + 8.4 + CAP * COIN + 6, P), '#4A433C', 'mid') }));
const front = [TUBE[0] + 10 * Math.SQRT1_2, TUBE[1] + 10 * Math.SQRT1_2];
art.push(C.line(Array.from({ length: CAP }, (_, i) => K.segment([front[0], front[1], Z0 + 6 + (i + 1) * COIN], [front[0] - 2.4, front[1] + 2.4, Z0 + 6 + (i + 1) * COIN], P)).join(''), 'mid'));
art.push(C.beam([-30, -44, Z0 + 82], [TUBE[0], TUBE[1], Z0 + 82], [0, 0, 1], 5, 5, P, C.NEUTRAL) + C.solid(K.cylinder(...TUBE, 3.2, Z0 + 72, 8, P, 16), DARK, { crease: 'mid' }));
art.push('<g id="drop"></g>');
// rail: back rail, sleepers, live traffic, front rail
const rail = (y) => C.solid(K.slabOf({ x: -114, y: y - 1.4, w: 210, d: 2.8, r: 1 }, Z0, 3, P, 3), C.solidTone('#d6cabb'), { line: 'mid' });
art.push(C.line(Array.from({ length: 18 }, (_, i) => K.lineOnTop([-110 + i * 12, -12], [-110 + i * 12, 12], Z0, P)).join(''), 'faint') + rail(-9));
art.push('<g id="traffic"></g>');
art.push(rail(9));
// 429 tray (front), the rejected live layer, then the turnstile and the exit box
art.push(C.solid(K.slabOf({ x: 8, y: 30, w: 34, d: 20, r: 2 }, Z0, 7, P, 4, 0.6), ROSE, { crease: 'lo', inner: C.fillPath(K.planOutline({ x: 10.5, y: 32.5, w: 29, d: 15, r: 1 }, Z0 + 7, P), '#5F574E', 'mid') }));
art.push('<g id="rejects"></g>');
art.push(C.solid(K.cylinder(0, 22, 4.6, Z0, 3, P, 20), DARK, { crease: 'mid' }) + C.solid(K.cylinder(0, 22, 3, Z0 + 3, 22, P, 18), C.NEUTRAL));
art.push('<g id="gate"></g>');
art.push(C.solid(K.slabOf({ x: 96, y: -16, w: 20, d: 32, r: 3 }, Z0, 24, P, 6, 0.8), GREEN, { crease: 'lo', inner: C.line(K.sideSeam({ x: 96, y: -16, w: 20, d: 32, r: 3 }, Z0 + 12, P), 'lo') }));

const live = `
const TUBE = ${JSON.stringify(TUBE)}, CAP = ${CAP}, COIN = ${COIN}, Z0 = ${Z0};
const AMBER = ${JSON.stringify(AMBER)};
const S = { tokens: CAP, refill: 0, ok: 0, no: 0, spawn: 0, balls: [], drops: [], flies: [], gate: 0, gateTo: 0 };
const ctl = (id) => +$('#' + id).value;
for (const id of ['rate', 'rps']) $('#' + id).addEventListener('input', () => { $('#' + id + '-v').textContent = $('#' + id).value + '/s'; });
const ball = (x, y, z, fill, r = 5.2) => { const [[sx, sy]] = pointsAt([[x, y, z]], P); return '<circle cx="' + sx.toFixed(1) + '" cy="' + (sy - r * 0.3).toFixed(1) + '" r="' + r + '" fill="' + fill + '" stroke="#211e1b" stroke-width="1.2"/>'; };
function draw() {
  let coins = '';
  const n = Math.floor(S.tokens);
  for (let i = 0; i < n; i++) coins += solid(cylinder(TUBE[0], TUBE[1], 8.4, Z0 + 6.4 + i * COIN, COIN - 0.7, P, 28, 0.4), AMBER, { crease: 'lo' });
  put('coins', coins);
  put('drop', S.drops.map((d) => solid(cylinder(TUBE[0], TUBE[1], 6, d.z, 2.2, P, 20), AMBER, { crease: 'lo' })).join(''));
  put('traffic', S.balls.filter((b) => !b.rej).map((b) => ball(b.x, 0, Z0 + 8, b.ok ? '#9fd08f' : '#f3b47f')).join('') + S.flies.map((f) => '<g opacity="' + (1 - f.t).toFixed(2) + '">' + solid(cylinder(f.x, f.y, 4, f.z, 1.6, P, 16), AMBER, { crease: 'lo' }) + '</g>').join(''));
  put('rejects', S.balls.filter((b) => b.rej).map((b) => '<g opacity="' + Math.min(1, b.life).toFixed(2) + '">' + ball(b.x, b.y, b.z, '#ec7a6f') + '</g>').join(''));
  let arms = '';
  for (let k = 0; k < 3; k++) { const a = S.gate + k * 2.0944; arms += beam([0, 22, Z0 + 23], [Math.cos(a) * 15, 22 + Math.sin(a) * 15, Z0 + 23], [0, 0, 1], 2.4, 2.4, P, NEUTRAL); }
  put('gate', arms + solid(cylinder(0, 22, 4.2, Z0 + 21, 5, P, 18), AMBER, { crease: 'lo' }));
  readout('fichas ' + n + '/' + CAP + ' · aceitas ' + S.ok + ' · 429 ' + S.no);
}
loop((dt) => {
  const rate = ctl('rate'), rps = ctl('rps');
  // refill: one coin leaves the nozzle every 1/rate s while the tube has room
  S.refill += dt * rate;
  while (S.refill >= 1) { S.refill -= 1; if (S.tokens + S.drops.length < CAP) S.drops.push({ z: Z0 + 72 }); }
  for (const d of S.drops) d.z -= dt * 120;
  S.drops = S.drops.filter((d) => { if (d.z <= Z0 + 6.4 + Math.floor(S.tokens) * COIN) { S.tokens = Math.min(CAP, Math.floor(S.tokens) + 1); return false; } return true; });
  // traffic: requests roll in from the left; at the turnstile each one spends a coin or is turned aside
  S.spawn += dt * rps;
  while (S.spawn >= 1) { S.spawn -= 1; S.balls.push({ x: -112, y: 0, z: Z0 + 8, ok: false, rej: false, life: 1 }); }
  for (const b of S.balls) {
    if (b.rej) { b.y = Math.min(40, b.y + dt * 60); b.x = Math.min(24, b.x + dt * 25); if (b.y >= 40) { b.z = Math.max(Z0 + 6, b.z - dt * 30); b.life -= dt * 0.7; } continue; }
    const before = b.x; b.x += dt * 80;
    if (before < 0 && b.x >= 0) {
      if (S.tokens >= 1) { S.tokens -= 1; b.ok = true; S.ok++; S.gateTo += 2.0944; S.flies.push({ x: TUBE[0], y: TUBE[1], z: Z0 + 8, t: 0 }); }
      else { b.rej = true; S.no++; }
    }
  }
  S.balls = S.balls.filter((b) => b.x < 98 && b.life > 0);
  for (const f of S.flies) { f.t += dt * 2.2; f.y = TUBE[1] + (0 - TUBE[1]) * f.t; f.z = Z0 + 8 + Math.sin(f.t * Math.PI) * 16; }
  S.flies = S.flies.filter((f) => f.t < 1);
  S.gate += (S.gateTo - S.gate) * (1 - Math.exp(-10 * dt));
  draw();
});
draw();
`;

const controls = `<label>reposição <input id="rate" type="range" min="0.5" max="5" step="0.5" value="2"><output id="rate-v">2/s</output></label>
<label>tráfego <input id="rps" type="range" min="0.5" max="8" step="0.5" value="3"><output id="rps-v">3/s</output></label>`;

fs.writeFileSync(OUT, figurePage({
  title: 'Rate limit · token bucket', fig: 'Fig 1', hint: 'suba o tráfego para esvaziar o tubo',
  readout: `fichas ${CAP}/${CAP} · aceitas 0 · 429 0`, svg: art.join('\n'), view: VIEW, P, live, controls,
  caption: 'Cada cliente tem um tubo com 10 fichas, reposto pelo dispensador. Cada requisição gasta uma ficha na catraca; com o tubo vazio, o gateway responde 429.',
}));
console.log(`✓ ${path.relative(process.cwd(), OUT)} · ${(fs.statSync(OUT).size / 1024).toFixed(0)} KB`);
