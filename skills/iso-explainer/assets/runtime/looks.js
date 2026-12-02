// iso-explainer · looks.js
// "Looks": a block can be drawn as a small physical object whose working IS what the component
// does (a boom gate for a gateway, a conveyor for a queue, a press for a worker…), in the style of
// the anatomy skill: many small precise solids, four-tone faces, painter's order, lines that end on
// something, one lit part, calm motion driven by the scene (packets, cpu, failures).
//
// A look is { build(e, P, pal) → { env, layers }, state(), ping(s, kind, failed), tick(s, dt, e) }.
//   layers: SVG strings in painter's order, or { live, draw(s, e) } parts the engine redraws when
//           tick() returns { [live]: true }.  env: { hx, hy, top } in world units (for the outline).
// Shared camera/painters are in looks-core.js; geometry comes from the vendored anatomy kit.
import { slabOf, cylinder, insetPlan, planOutline, lineOnTop, onTop, segment, pathOf, sideRing, pointsAt, radialTicks, ring, knurl, dotGrid } from './kit.js';
import { MORE_LOOKS, MORE_GLYPHS } from './looks-more.js';
import { W, NEUTRAL, toneOf, solidTone, solid, line, stroke, glass, fillPath, dots, screw, add, mul, beam, plinth, env, rig, planeX, planeY, gear, circle2 } from './looks-core.js';

/* ───────────────────────── catalogue ───────────────────────── */

// GATEWAY: a boom barrier with a cabinet and a two-lens lamp. Each request lifts the boom;
// a failure (429/401) flashes the lamp red.
const gateway = {
  build(e, P, pal) {
    const hx = (e.d ?? e.s) * W / 2, hy = (e.w ?? e.s) * W / 2, u = Math.min(hx, hy) / 40, z0 = 6 * u;
    const at = (x, y, z) => [x * u, y * u, z0 + z * u];
    const pl = (x, y, w, d, r) => ({ x: x * u, y: y * u, w: w * u, d: d * u, r: r * u });
    const out = [plinth(P, hx, hy, z0, toneOf(pal))];
    // lane: two edge lines and chevrons pointing along +x
    out.push(line(lineOnTop([-34 * u, -8 * u], [34 * u, -8 * u], z0, P), 'lo') + line(lineOnTop([-34 * u, 24 * u], [34 * u, 24 * u], z0, P), 'lo'));
    for (const cx of [8, 20]) out.push(line(onTop([[cx * u - 3 * u, 4 * u], [cx * u + 2 * u, 8 * u], [cx * u - 3 * u, 12 * u]], z0, P), 'mid', 0.9));
    // bollards at the lane mouth (back, then front)
    const bollard = (x, y) => solid(cylinder(x * u, y * u, 3 * u, z0, 13 * u, P, 20), NEUTRAL) +
      solid(cylinder(x * u, y * u, 3.05 * u, z0 + 7 * u, 2.6 * u, P, 20), solidTone('#efb041'), { line: 'mid', crease: 'faint' });
    out.push(bollard(-33, -12));
    // cabinet with cap, door, vents and the lamp head
    const cab = pl(-32, -36, 26, 24, 3);
    const door = pointsAt([at(-28, -12, 6), at(-12, -12, 6), at(-12, -12, 34), at(-28, -12, 34)], P);
    const vents = [0, 1, 2, 3].map((i) => segment(at(-6, -32 + i * 4, 30), at(-6, -29.4 + i * 4, 30), P) + segment(at(-6, -32 + i * 4, 25), at(-6, -29.4 + i * 4, 25), P)).join('');
    out.push(solid(slabOf(cab, z0, 42 * u, P, 6, 0.8), toneOf(pal), {
      inner: line(pathOf(door, true), 'mid') + dots(pointsAt([at(-14.5, -12, 20)], P), 1.1) + line(vents, 'mid'),
    }));
    out.push(solid(slabOf(pl(-34, -38, 30, 28, 3.5), z0 + 42 * u, 3.5 * u, P, 6, 0.6), NEUTRAL, { crease: 'lo' }));
    out.push(solid(slabOf(pl(-28, -32, 11, 11, 2.5), z0 + 45.5 * u, 12 * u, P, 6, 0.5), solidTone('#3B3530'), { crease: 'mid' }));
    // axle boss on the cabinet's +x face
    out.push(fillPath(sideRing(at(-6, -22, 30), 4.2 * u, 'x', P, 18), '#ebe3d7') + dots(pointsAt([at(-6, -22, 30)], P), 1.3));
    // fork post the boom rests on (front)
    const fork = solid(slabOf(pl(-6.5, 30, 9, 7, 1.5), z0, 26 * u, P, 4, 0.6), toneOf(pal)) +
      solid(slabOf(pl(-6.5, 30, 2.2, 7, 0.6), z0 + 26 * u, 5 * u, P, 3), NEUTRAL) +
      solid(slabOf(pl(0.3, 30, 2.2, 7, 0.6), z0 + 26 * u, 5 * u, P, 3), NEUTRAL);
    const bollard2 = bollard(33, 28);
    // live: lamp lenses (green / red), then the boom in front of the cabinet, then the fork and front bollard
    const lens = (z, fill) => fillPath(sideRing(at(-22.5, -21, z), 2.4 * u, 'y', P, 16), fill, 'hi');
    const lamp = (s) => `<g opacity="${(1 - s.red).toFixed(2)}">${lens(53.5, '#7fc278')}</g><g opacity="${s.red.toFixed(2)}">${lens(53.5, '#e5534b')}</g>${lens(48.5, '#8a8076')}`;
    const boom = (s) => {
      const a = (s.angle * Math.PI) / 180, piv = at(-2, -22, 30), dir = [0, Math.cos(a), Math.sin(a)];
      const p = (t) => add(piv, mul(dir, t * u)), side = [1, 0, 0];
      let svg = beam(p(-8), p(-2), side, 5.4 * u, 5.4 * u, P, solidTone('#5F574E'), { line: 'hi' }); // counterweight
      const seg = 9.6;
      for (let i = 0; i < 6; i++) svg += beam(p(-2 + i * seg), p(-2 + (i + 1) * seg), side, 3.8 * u, 3.6 * u, P, i % 2 ? solidTone('#e5534b') : NEUTRAL, { line: 'hi' });
      return svg + dots(pointsAt([at(-2, -22, 30)], P), 1.3);
    };
    return {
      env: env(hx, hy, z0 + 58 * u),
      layers: [...out, { live: 'lamp', draw: lamp }, { live: 'boom', draw: boom }, fork, bollard2],
    };
  },
  state: () => ({ angle: 0, open: 0, red: 0 }),
  ping(s, kind, failed) { if (failed || kind === 'kill') s.red = 1; else s.open = 0.3; },
  tick(s, dt) {
    s.open = Math.max(0, s.open - dt);
    const target = s.open > 0 ? 62 : 0, k = target > s.angle ? 9 : 4.5;
    const prev = { angle: s.angle, red: s.red };
    s.angle += (target - s.angle) * (1 - Math.exp(-k * dt));
    s.red = Math.max(0, s.red - dt * 1.4);
    return { boom: Math.abs(s.angle - prev.angle) > 0.05, lamp: s.red > 0 || prev.red > 0 };
  },
};

// QUEUE: a belt conveyor on legs; trays ride the belt from the intake hopper to the far end.
// The belt runs while messages are in the scene; `items` sets how many trays are queued.
const queue = {
  build(e, P, pal) {
    const hx = (e.d ?? e.s) * W / 2, hy = (e.w ?? e.s) * W / 2, u = Math.min(hx, hy) / 40, z0 = 6 * u;
    const L = Math.min(hx - 4 * u, 46 * u); // half belt length (uses the long side when the block is long)
    const zb = z0 + 22 * u; // belt surface
    const pl = (x, y, w, d, r = 1) => ({ x, y, w, d, r });
    const at = (x, y, z) => [x, y, z];
    const out = [plinth(P, hx, hy, z0, toneOf(pal))];
    const leg = (x, y) => solid(slabOf(pl(x - 2 * u, y - 2 * u, 4 * u, 4 * u, 0.8 * u), z0, 16 * u, P, 3, 0.4), NEUTRAL);
    const foot = (x, y) => solid(slabOf(pl(x - 2.6 * u, y - 2.6 * u, 5.2 * u, 5.2 * u, 1 * u), z0, 1.2 * u, P, 3), NEUTRAL, { line: 'mid' });
    const ys = [-15 * u, 15 * u], xs = [-L + 5 * u, L - 5 * u];
    // back legs, back rail
    out.push(foot(xs[0], ys[0]) + foot(xs[1], ys[0]) + leg(xs[0], ys[0]) + leg(xs[1], ys[0]));
    const rail = (y) => solid(slabOf(pl(-L, y - 2.6 * u, L * 2, 5.2 * u, 1.4 * u), zb - 8 * u, 11 * u, P, 4, 0.5), toneOf(pal), { crease: 'lo' })
      + line(segment([-L + 4 * u, y + 2.6 * u, zb - 3 * u], [L - 4 * u, y + 2.6 * u, zb - 3 * u], P), 'mid');
    out.push(rail(-15 * u));
    // belt: dark rubber slab, then live cleats and trays
    const belt = pl(-L + 1 * u, -12.8 * u, L * 2 - 2 * u, 25.6 * u, 3 * u);
    out.push(solid(slabOf(belt, zb - 2.5 * u, 2.5 * u, P, 6), solidTone('#4A433C'), { line: 'hi', crease: 'mid' }));
    // intake hopper over the back end
    const hop = pl(-L - 2 * u, -12 * u, 14 * u, 24 * u, 2 * u);
    const hopper = solid(slabOf(hop, zb + 1 * u, 11 * u, P, 4, 0.6), NEUTRAL, { inner: fillPath(planOutline(insetPlan(hop, 2.5 * u), zb + 12 * u, P), '#4A433C', 'mid') });
    const items = Math.max(0, Math.min(6, e.items ?? 3));
    const span = L * 2 - 12 * u, gap = span / Math.max(3, items + 1);
    const cleats = (s) => {
      const step = 7 * u, off = (s.t * 9 * u) % step; let d = '';
      for (let x = -L + 3 * u + off; x < L - 2 * u; x += step) d += lineOnTop([x, -12 * u], [x, 12 * u], zb, P);
      return line(d, 'lo', 0.7);
    };
    const trays = (s) => {
      let out2 = '';
      const list = [];
      for (let i = 0; i < items; i++) list.push(-L + 12 * u + ((i * gap + s.t * 9 * u) % span));
      list.sort((a, b) => a - b); // far (small x) first
      for (const x of list) {
        const edge = Math.min(x - (-L + 9 * u), L - 2 * u - x) / (6 * u);
        const o = Math.max(0, Math.min(1, edge));
        const t = pl(x - 6.5 * u, -8 * u, 13 * u, 16 * u, 1.2 * u);
        const flap = onTop([[x - 6.5 * u, -8 * u], [x, 0], [x - 6.5 * u, 8 * u]], zb + 7 * u, P);
        out2 += `<g opacity="${o.toFixed(2)}">${solid(slabOf(t, zb, 7 * u, P, 4, 0.4), { top: '#fbe5bd', shade: ['#e9b85f', '#efc477', '#f4d18f', '#f8dca6'] }, { inner: line(flap, 'mid') })}</g>`;
      }
      return out2;
    };
    // front legs, front rail with drum caps, end tray
    const caps = [-L + 4 * u, L - 4 * u].map((x) => fillPath(sideRing(at(x, 17.7 * u, zb - 3 * u), 3 * u, 'y', P, 16), '#ebe3d7', 'hi') + dots(pointsAt([at(x, 17.7 * u, zb - 3 * u)], P), 1)).join('');
    const front = foot(xs[0], ys[1]) + foot(xs[1], ys[1]) + leg(xs[0], ys[1]) + leg(xs[1], ys[1]) + rail(15 * u) + caps;
    return {
      env: env(hx, hy, zb + 12 * u),
      layers: [...out, { live: 'cleats', draw: cleats }, { live: 'trays', draw: trays }, hopper, front],
    };
  },
  state: () => ({ t: 0, speed: 0.35 }),
  ping(s) { s.speed = 1; },
  tick(s, dt) { s.speed += (0.35 - s.speed) * (1 - Math.exp(-0.8 * dt)); s.t += dt * s.speed; return { cleats: true, trays: true }; },
};


// SERVER (API, service): an open rack of blade servers between four posts. Drive-bay LEDs blink
// faster as `cpu` rises; heat glows through the engine's overlay.
const server = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base, solid(slabOf(pl(-24, -22, 48, 44, 2), z0, 3 * u, P, 4), solidTone('#5F574E'), { crease: 'mid' })];
    const H = 50, zb = 3;
    const post = (x, y) => solid(slabOf(pl(x, y, 4, 4, 0.8), Z(zb), H * u, P, 3, 0.4), toneOf(pal));
    out.push(post(-22, -20));
    const levels = [0, 1, 2, 3].map((i) => zb + 1.5 + i * 12);
    for (const zl of levels) {
      const bays = [-14, -8, -2, 4].map((y) => planeX(18 * u, [[y * u, Z(zl + 2)], [(y + 4.6) * u, Z(zl + 2)], [(y + 4.6) * u, Z(zl + 8)], [y * u, Z(zl + 8)]], P)).join('');
      const vent = [-14, -9, -4, 1, 6, 11].map((x) => segment(at(x, 16, zl + 3), at(x + 3, 16, zl + 3), P) + segment(at(x, 16, zl + 6.5), at(x + 3, 16, zl + 6.5), P)).join('');
      out.push(solid(slabOf(pl(-20, -16, 38, 32, 1), Z(zl), 10 * u, P, 3, 0.4), NEUTRAL, {
        inner: line(bays, 'lo') + line(vent, 'lo') + line(segment(at(18, 9, zl + 5), at(18, 14, zl + 5), P), 'hi', 1.4),
      }));
    }
    const front = post(-22, 16) + post(16, -20) + post(16, 16) +
      solid(slabOf(pl(-24, -22, 44, 42, 2), Z(zb + H), 3 * u, P, 4, 0.6), toneOf(pal), { crease: 'lo' }) +
      [[-20, -18], [-20, 14], [14, -18], [14, 14]].map(([x, y]) => screw(P, (x + 2) * u, (y + 2) * u, Z(zb + H + 3))).join('');
    const leds = (s) => levels.map((zl, i) => {
      const on = (k) => ((s.t * (0.9 + i * 0.23) + k * 0.37 + i * 0.61) % 1) < 0.55;
      return [0, 1].map((k) => { const [[x, y]] = pointsAt([at(18, -14 + k * 6 + 2.3, zl + 5)], P); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.25 * u + 0.4).toFixed(2)}" fill="${on(k) ? (s.hot ? '#efb041' : '#7fc278') : '#b8ad9f'}" stroke="#211e1b" stroke-width=".5"/>`; }).join('');
    }).join('');
    return { env: env(hx, hy, Z(zb + H + 3)), layers: [...out, front, { live: 'leds', draw: leds }] };
  },
  state: () => ({ t: 0, key: '', hot: false }),
  ping(s) { s.t += 0.13; },
  tick(s, dt, e) {
    const cpu = e?.cpu >= 0 ? e.cpu : 0.3;
    s.t += dt * (0.6 + cpu * 3.4); s.hot = cpu >= 0.85;
    const key = `${Math.floor(s.t * 8)}|${s.hot}`;
    if (key === s.key) return null;
    s.key = key; return { leds: true };
  },
};

// BALANCER: a turntable distributor. Requests come in at the back; a lit pointer turns to the
// outlet the next request will take (round robin by default).
const PORTS = [-55, 0, 55];
const balancer = {
  build(e, P, pal) {
    const { u, z0, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const rad = (a) => (a * Math.PI) / 180, polar = (a, r, z) => [Math.cos(rad(a)) * r * u, Math.sin(rad(a)) * r * u, Z(z)];
    const port = (a) => beam(polar(a, 22, 6), polar(a, 33, 6), [0, 0, 1], 9 * u, 10 * u, P, NEUTRAL) +
      beam(polar(a, 33, 6), polar(a, 35, 6), [0, 0, 1], 11 * u, 12 * u, P, toneOf(pal));
    const out = [base, solid(slabOf({ x: -38 * u, y: -5 * u, w: 16 * u, d: 10 * u, r: 2 * u }, Z(2), 9 * u, P, 4, 0.5), NEUTRAL), port(PORTS[0])];
    const tk = radialTicks(0, 0, 22 * u, 24, 4, Z(10), [1.6 * u, 3.4 * u], P);
    out.push(solid(cylinder(0, 0, 25 * u, z0, 10 * u, P, 40, 0.8), toneOf(pal), { crease: 'lo' }) + line(ring(0, 0, 17 * u, Z(10), P), 'lo') + line(tk.minor, 'lo') + line(tk.major, 'mid'));
    const front = port(PORTS[1]) + port(PORTS[2]);
    const arm = (s) => {
      const a = rad(s.ang), tip = [Math.cos(a) * 21 * u, Math.sin(a) * 21 * u, Z(13)];
      return beam([0, 0, Z(13)], tip, [0, 0, 1], 3 * u, 4.4 * u, P, solidTone('#e5534b')) +
        solid(cylinder(0, 0, 7 * u, Z(10), 5 * u, P, 24, 0.5), NEUTRAL, { inner: line(knurl(0, 0, 7 * u, Z(10), Z(15), 28, P), 'lo') }) +
        dots(pointsAt([[0, 0, Z(15)]], P), 1.3);
    };
    return { env: env(hx, hy, Z(17)), layers: [...out, front, { live: 'arm', draw: arm }] };
  },
  state: () => ({ ang: PORTS[0], idx: 0 }),
  ping(s) { s.idx = (s.idx + 1) % PORTS.length; },
  tick(s, dt) {
    const target = PORTS[s.idx], prev = s.ang;
    s.ang += (target - s.ang) * (1 - Math.exp(-7 * dt));
    return Math.abs(s.ang - prev) > 0.05 ? { arm: true } : null;
  },
};

// WORKER: a bench press. Each job that arrives brings the ram down on the workpiece; the drive
// gears on the head turn faster as `cpu` rises.
const worker = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base];
    out.push(solid(slabOf(pl(-30, -24, 60, 48, 3), z0, 14 * u, P, 6, 0.8), toneOf(pal), {
      crease: 'lo', inner: line(segment(at(30, -18, 4), at(30, 18, 4), P) + segment(at(-24, 24, 4), at(24, 24, 4), P), 'mid'),
    }));
    for (const [x, y] of [[-26, -20], [-26, 20], [26, -20], [26, 20]]) out.push(screw(P, x * u, y * u, Z(14)));
    out.push(solid(slabOf(pl(-30, -12, 12, 24, 2), Z(14), 30 * u, P, 4, 0.6), NEUTRAL, { inner: line(segment(at(-18, 12, 20), at(-18, 12, 38), P), 'lo') }));
    out.push(solid(slabOf(pl(-1, -9, 18, 18, 1), Z(14), 3 * u, P, 4, 0.4), solidTone('#8a8076'), { crease: 'mid' }));
    out.push(solid(slabOf(pl(3, -5, 10, 10, 1), Z(17), 2.5 * u, P, 4), { top: '#fbe5bd', shade: ['#e9b85f', '#efc477', '#f4d18f', '#f8dca6'] }, { line: 'hi' }));
    const ram = (s) => {
      const bottom = 26 - s.press * 6.4;
      return solid(slabOf(pl(2, -6, 12, 12, 1.5), Z(bottom), (44 - bottom) * u, P, 4, 0.4), solidTone('#5F574E'), { crease: 'mid', inner: line(segment(at(14, 0, bottom + 2), at(14, 0, 42), P), 'mid') });
    };
    const head = solid(slabOf(pl(-30, -10, 46, 20, 2), Z(44), 12 * u, P, 4, 0.6), toneOf(pal), { crease: 'lo' });
    const gears = (s) => {
      const big = planeY(10 * u, gear(-20 * u, Z(50), 5.2 * u, 10, s.rot), P), small = planeY(10 * u, gear(-10.6 * u, Z(50), 3.6 * u, 7, -s.rot * 1.44 + 0.2), P);
      return fillPath(big, '#ebe3d7') + fillPath(small, '#d6cabb') + dots(pointsAt([at(-20, 10, 50), at(-10.6, 10, 50)], P), 1) +
        fillPath(planeY(10 * u, circle2(-20 * u, Z(50), 1.6 * u, 12), P), '#e5534b');
    };
    const panel = solid(slabOf(pl(14, 16, 12, 8, 1), Z(14), 7 * u, P, 3, 0.4), NEUTRAL) +
      dots(pointsAt([at(17, 24, 18)], P), 1.3, '#7fc278') + dots(pointsAt([at(22, 24, 18)], P), 1.3, '#e5534b');
    return { env: env(hx, hy, Z(56)), layers: [...out, { live: 'ram', draw: ram }, head, { live: 'gears', draw: gears }, panel] };
  },
  state: () => ({ rot: 0, press: 0, hit: 0 }),
  ping(s) { s.hit = 1; },
  tick(s, dt, e) {
    const cpu = e?.cpu >= 0 ? e.cpu : 0.35, prev = s.press;
    s.rot += dt * (0.5 + cpu * 3.2);
    s.hit = Math.max(0, s.hit - dt * 2.6);
    const target = s.hit > 0.55 ? 1 : 0;
    s.press += (target - s.press) * (1 - Math.exp(-(target ? 16 : 5) * dt));
    return { gears: true, ram: Math.abs(s.press - prev) > 0.002 };
  },
};

// DATABASE: a stack of platters on a spindle with a read/write arm; the top platter's index marks
// turn when writes land. A glass gauge beside it shows `cpu` as the fill level (if set).
const database = {
  build(e, P, pal) {
    const { u, z0, at, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base, solid(cylinder(20 * u, -22 * u, 2.6 * u, z0, 44 * u, P, 16), NEUTRAL)];
    out.push(solid(cylinder(0, 0, 25 * u, z0, 4 * u, P, 40, 0.6), solidTone('#5F574E'), { crease: 'mid' }));
    const tone = toneOf(pal);
    for (let i = 0; i < 4; i++) {
      const z = 4 + i * 9.5;
      out.push(solid(cylinder(0, 0, 3.4 * u, Z(z - 3.5), 3.5 * u, P, 16), NEUTRAL, { line: 'mid' }));
      out.push(solid(cylinder(0, 0, 22 * u, Z(z), 6 * u, P, 48, 0.6), tone, { crease: 'lo', inner: line(ring(0, 0, 16 * u, Z(z + 6), P), 'faint') }));
    }
    const top = 4 + 3 * 9.5 + 6;
    const marks = (s) => {
      let d = '';
      for (let i = 0; i < 8; i++) { const a = s.rot + (i / 8) * Math.PI * 2; d += lineOnTop([Math.cos(a) * 9 * u, Math.sin(a) * 9 * u], [Math.cos(a) * 14 * u, Math.sin(a) * 14 * u], Z(top), P); }
      return line(d, 'mid') + solid(cylinder(0, 0, 5.5 * u, Z(top), 3 * u, P, 20, 0.4), NEUTRAL, { inner: line(knurl(0, 0, 5.5 * u, Z(top), Z(top + 3), 22, P), 'lo') });
    };
    const arm = (s) => {
      const a = 1.95 + s.sweep * 0.45, piv = [20 * u, -22 * u, Z(top + 2)]; // points over the platters, sweeps toward the hub on a write
      return beam(piv, [piv[0] + Math.cos(a) * 24 * u, piv[1] + Math.sin(a) * 24 * u, piv[2]], [0, 0, 1], 2 * u, 3 * u, P, solidTone('#e5534b')) +
        solid(cylinder(20 * u, -22 * u, 3.4 * u, Z(top), 4 * u, P, 16), NEUTRAL);
    };
    const gauge = (s, cur) => {
      const lv = cur?.cpu >= 0 ? Math.max(0, Math.min(1, cur.cpu)) : -1;
      if (lv < 0) return '';
      const fill = lv < 0.6 ? solidTone('#9fd08f') : lv < 0.85 ? solidTone('#f2c063') : solidTone('#ec7a6f');
      return solid(cylinder(-22 * u, 24 * u, 4.6 * u, z0, 2 * u, P, 20), NEUTRAL) +
        (lv > 0.01 ? solid(cylinder(-22 * u, 24 * u, 3.2 * u, Z(2), 38 * lv * u, P, 20), fill, { line: 'mid' }) : '') +
        glass(cylinder(-22 * u, 24 * u, 3.6 * u, Z(2), 38 * u, P, 20)) +
        solid(cylinder(-22 * u, 24 * u, 4.6 * u, Z(40), 2 * u, P, 20), NEUTRAL);
    };
    return { env: env(hx, hy, Z(top + 6)), layers: [...out, { live: 'marks', draw: marks }, { live: 'arm', draw: arm }, { live: 'gauge', draw: gauge }] };
  },
  state: () => ({ rot: 0, spin: 0.15, sweep: 0, w: 0, lv: null }),
  ping(s) { s.spin = 2.4; s.w = 1; },
  tick(s, dt, e) {
    s.spin += (0.15 - s.spin) * (1 - Math.exp(-1.6 * dt)); s.rot += dt * s.spin;
    s.w = Math.max(0, s.w - dt * 1.8); const prev = s.sweep; s.sweep += ((s.w > 0 ? 1 : 0) - s.sweep) * (1 - Math.exp(-6 * dt));
    const lv = e?.cpu ?? null, lvDirty = lv !== s.lv; s.lv = lv;
    return { marks: true, arm: Math.abs(s.sweep - prev) > 0.002, gauge: lvDirty };
  },
};

// CACHE: a card-index cabinet. On a hit one drawer slides out with the card raised; the next hit
// opens the next drawer.
const cache = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const cols = [[-21, -2.5], [2.5, 21]], rows = [[4, 14], [17, 27], [30, 40]];
    const front = (y0, y1, z0r, z1r) => planeX(12 * u, [[y0 * u, Z(z0r)], [y1 * u, Z(z0r)], [y1 * u, Z(z1r)], [y0 * u, Z(z1r)]], P);
    let faces = '';
    for (const [y0, y1] of cols) for (const [za, zb] of rows) {
      const m = (y0 + y1) / 2;
      faces += line(front(y0, y1, za, zb), 'mid') + line(planeX(12 * u, [[(m - 3) * u, Z(zb - 3)], [(m + 3) * u, Z(zb - 3)], [(m + 3) * u, Z(zb - 1.5)], [(m - 3) * u, Z(zb - 1.5)]], P), 'lo') +
        line(segment(at(12, m - 3.5, za + 3.5), at(12, m + 3.5, za + 3.5), P), 'hi', 1.6);
    }
    const out = [base, solid(slabOf(pl(-22, -24, 34, 48, 2), z0, 43 * u, P, 6, 0.8), toneOf(pal), { crease: 'lo', inner: faces })];
    out.push(solid(slabOf(pl(-18, -14, 18, 20, 1.5), Z(43), 4 * u, P, 4, 0.4), NEUTRAL));
    for (let i = 0; i < 4; i++) out.push(solid(slabOf(pl(-15 + i * 3.6, -12, 0.9, 16, 0.2), Z(45), 6 * u, P, 2), i === 2 ? solidTone('#fbe5bd') : solidTone('#fbf7f0'), { line: 'mid', crease: 'faint' }));
    const drawer = (s) => {
      if (s.out < 0.02) return '';
      const [y0, y1] = cols[s.idx % 2], [za, zb] = rows[Math.floor(s.idx / 2) % 3], dx = s.out * 12;
      const hole = fillPath(front(y0, y1, za, zb), '#4A433C', 'mid');
      const box = solid(slabOf(pl(12 - 1, y0 + 0.4, dx + 1, y1 - y0 - 0.8, 0.6), Z(za + 0.4), (zb - za - 0.8) * u, P, 3), toneOf(pal), { crease: 'lo' });
      const card = solid(slabOf(pl(12 + dx * 0.45, (y0 + y1) / 2 - 5, 0.9, 10, 0.2), Z(zb - 2), 6 * s.out * u, P, 2), solidTone('#fbe5bd'), { line: 'hi' });
      return hole + box + card;
    };
    return { env: env(hx, hy, Z(51)), layers: [...out, { live: 'drawer', draw: drawer }] };
  },
  state: () => ({ out: 0, open: 0, idx: 0 }),
  ping(s, kind, failed) { if (failed) return; if (s.open <= 0) s.idx = (s.idx + 1) % 6; s.open = 0.7; },
  tick(s, dt) {
    s.open = Math.max(0, s.open - dt); const prev = s.out;
    s.out += ((s.open > 0 ? 1 : 0) - s.out) * (1 - Math.exp(-(s.open > 0 ? 10 : 6) * dt));
    return Math.abs(s.out - prev) > 0.002 ? { drawer: true } : null;
  },
};

// EXTERNAL (PSP, bank, third-party API): a payment terminal on a counter. Each call pushes the
// card into the slot; the status lamp answers green (ok) or red (failed).
const external = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base, solid(slabOf(pl(-30, -28, 56, 52, 3), z0, 14 * u, P, 6, 0.8), NEUTRAL, {
      crease: 'lo', inner: line(segment(at(26, -22, 7), at(26, 20, 7), P), 'lo'),
    })];
    out.push(solid(slabOf(pl(-12, -14, 28, 28, 3), Z(14), 6 * u, P, 6, 0.6), toneOf(pal), { crease: 'lo' }));
    const screen = fillPath(onTop([[-9 * u, -10 * u], [1 * u, -10 * u], [1 * u, 10 * u], [-9 * u, 10 * u]], Z(26), P, true), '#2F2B27', 'hi') +
      stroke(lineOnTop([-6.5 * u, -7 * u], [-6.5 * u, 4 * u], Z(26), P) + lineOnTop([-3.5 * u, -7 * u], [-3.5 * u, 1 * u], Z(26), P) + lineOnTop([-0.5 * u, -7 * u], [-0.5 * u, 6 * u], Z(26), P), '#9fd08f', 1.3);
    const keys = dots(dotGrid(5 * u, -7 * u, 3, 4, 4.4 * u, Z(26), P).filter((_, i) => i < 12), 1.25 * u + 0.25, '#6f6559');
    out.push(solid(slabOf(pl(-10, -12, 24, 24, 3), Z(20), 6 * u, P, 6, 0.6), NEUTRAL, { crease: 'faint', inner: screen + keys }));
    const card = (s) => {
      const z = 26 + 1 + (1 - s.ins) * 12;
      return solid(slabOf(pl(-11.4, -7, 1.2, 14, 0.3), Z(z - 10), 10 * u, P, 2), solidTone('#a9c5e8'), { line: 'hi' }) +
        line(segment(at(-10.2, -7, z - 2.5), at(-10.2, 7, z - 2.5), P), 'hi', 1.6);
    };
    const slot = line(lineOnTop([-11 * u, -8 * u], [-11 * u, 8 * u], Z(26), P), 'hi', 1.8);
    const lamp = (s) => { const [[x, y]] = pointsAt([at(12, 10, 26)], P); const c = s.red > 0 ? '#e5534b' : s.ok > 0 ? '#7fc278' : '#b8ad9f'; return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(2 * u + 0.5).toFixed(2)}" fill="${c}" stroke="#211e1b" stroke-width=".7"/>`; };
    return { env: env(hx, hy, Z(40)), layers: [...out, slot, { live: 'card', draw: card }, { live: 'lamp', draw: lamp }] };
  },
  state: () => ({ ins: 0, push: 0, ok: 0, red: 0 }),
  ping(s, kind, failed) { s.push = 0.45; if (failed) s.red = 1; else s.ok = 1; },
  tick(s, dt) {
    s.push = Math.max(0, s.push - dt); const prev = s.ins, pr = [s.ok > 0, s.red > 0];
    s.ins += ((s.push > 0 ? 1 : 0) - s.ins) * (1 - Math.exp(-9 * dt));
    s.ok = Math.max(0, s.ok - dt * 1.2); s.red = Math.max(0, s.red - dt * 0.9);
    const lamp = pr[0] !== (s.ok > 0) || pr[1] !== (s.red > 0);
    return Math.abs(s.ins - prev) > 0.002 || lamp ? { card: true, lamp } : null;
  },
};

// DLQ: a wheeled bin with its lid thrown back; dead letters drop in from above and stay there.
const dlq = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const wheel = (x, y) => solid(cylinder(x * u, y * u, 3.4 * u, z0, 4 * u, P, 16), solidTone('#4A433C'), { crease: 'mid' });
    const ribs = [-14, -4, 6].map((x) => segment(at(x, 22, 8), at(x, 22, 28), P)).join('') + [-12, 0, 12].map((y) => segment(at(22, y, 8), at(22, y, 28), P)).join('');
    const out = [base, wheel(-20, -16), wheel(-20, 16), wheel(18, -16)];
    out.push(beam([-28 * u, -22 * u, Z(34)], [(-28 - 14) * u, -22 * u, Z(34 + 24)], [0, 1, 0], 44 * u, 2.2 * u, P, solidTone('#5F574E')));
    out.push(solid(slabOf(pl(-26, -22, 48, 44, 3), Z(4), 27 * u, P, 6, 0.8), toneOf(pal), { crease: 'lo', inner: line(ribs, 'mid') }));
    const inside = insetPlan(pl(-28, -24, 52, 48, 3), 3 * u);
    out.push(solid(slabOf(pl(-28, -24, 52, 48, 3), Z(31), 3 * u, P, 6, 0.5), solidTone('#5F574E'), { crease: 'mid', inner: fillPath(planOutline(inside, Z(34), P), '#2F2B27', 'mid') }));
    const n = Math.max(1, Math.min(5, e.items ?? 3));
    for (let i = 0; i < n; i++) {
      const x = -14 + (i * 13) % 30, y = -10 + ((i * 17) % 22);
      out.push(beam([x * u, y * u, Z(33.5)], [(x + 10) * u, (y + 2) * u, Z(35 + (i % 2) * 2)], [-0.2, 1, 0], 12 * u, 1.2 * u, P, solidTone('#f6cd82')));
    }
    const drop = (s) => {
      if (s.fall < 0) return '';
      const z = 70 - s.fall * 36, o = Math.min(1, (z - 34) / 6);
      return o <= 0 ? '' : `<g opacity="${o.toFixed(2)}">${beam([-4 * u, -4 * u, Z(z)], [6 * u, 0, Z(z + 2)], [-0.3, 1, 0.2], 12 * u, 1.2 * u, P, solidTone('#ec7a6f'))}</g>`;
    };
    const front = wheel(18, 16);
    return { env: env(hx, hy, Z(58)), layers: [...out, { live: 'drop', draw: drop }, front] };
  },
  state: () => ({ fall: -1 }),
  ping(s) { if (s.fall < 0 || s.fall > 0.9) s.fall = 0; },
  tick(s, dt) {
    if (s.fall < 0) return null;
    s.fall += dt * 1.6; if (s.fall > 1.05) s.fall = -1;
    return { drop: true };
  },
};

// SCHEDULER (cron, timers, delayed jobs): a twin-bell alarm clock. The hands sweep; when a job
// fires, the hammer rings the bells.
const scheduler = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const cz = 27, R = 15;
    const out = [base];
    for (const y of [-14, 14]) out.push(solid(slabOf(pl(-7, y - 3, 8, 6, 1.5), z0, 5 * u, P, 3), solidTone('#5F574E'), { crease: 'mid' }));
    const ticks = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, r0 = i % 3 ? R - 2.2 : R - 4; return segment([5.2 * u, -Math.sin(a) * r0 * u, Z(cz + Math.cos(a) * r0)], [5.2 * u, -Math.sin(a) * (R - 0.6) * u, Z(cz + Math.cos(a) * (R - 0.6))], P); }).join('');
    const face = fillPath(planeX(5.2 * u, circle2(0, Z(cz), R * u, 36), P), '#fbf7f0', 'mid') + line(ticks, 'hi', 1.1);
    out.push(solid(slabOf(pl(-8, -21, 13, 42, 6), Z(5), 42 * u, P, 6, 0.8), toneOf(pal), { crease: 'lo', inner: fillPath(planeX(5 * u, circle2(0, Z(cz), (R + 2.2) * u, 36), P), '#ebe3d7', 'hi') + face }));
    const bell = (y) => solid(cylinder(-1.5 * u, y * u, 6 * u, Z(47), 3 * u, P, 24, 0.6), solidTone('#d6cabb'), { crease: 'mid' }) + solid(cylinder(-1.5 * u, y * u, 4 * u, Z(50), 2.2 * u, P, 20), solidTone('#ebe3d7'));
    out.push(solid(cylinder(-1.5 * u, 0, 1.4 * u, Z(47), 4 * u, P, 12), NEUTRAL, { line: 'mid' }));
    const hands = (s) => {
      const hand = (a, L, w) => line(segment([5.4 * u, 0, Z(cz)], [5.4 * u, -Math.sin(a) * L * u, Z(cz + Math.cos(a) * L)], P), 'hi', w);
      return hand(s.t * 0.07, 8, 2.2) + hand(s.t * 0.8, 12, 1.5) + stroke(segment([5.5 * u, 0, Z(cz)], [5.5 * u, Math.sin(s.t * 6) * -3 * u, Z(cz + Math.cos(s.t * 6) * -3)], P), '#e5534b', 0.8) + dots(pointsAt([[5.5 * u, 0, Z(cz)]], P), 1.5);
    };
    const bells = (s) => {
      const k = Math.sin(s.t * 40) * s.ring * 1.6;
      return `<g transform="translate(${k.toFixed(2)} 0)">${bell(-12) + bell(12)}</g>` + solid(slabOf(pl(-3.5 + k * 0.2, -1.5 + k, 4, 3, 0.6), Z(49), 6 * u, P, 3), solidTone('#5F574E'));
    };
    return { env: env(hx, hy, Z(56)), layers: [...out, { live: 'bells', draw: bells }, { live: 'hands', draw: hands }] };
  },
  state: () => ({ t: 0, ring: 0 }),
  ping(s) { s.ring = 1; },
  tick(s, dt) { s.t += dt; s.ring = Math.max(0, s.ring - dt * 1.5); return { hands: true, bells: s.ring > 0 }; },
};

// LLM / AI model: a processor on its board. The die's cells light up while it is thinking; every
// request sends a wave across them.
const llm = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base];
    let traces = '';
    const vias = [];
    for (let i = -3; i <= 3; i++) {
      const y = i * 5; traces += lineOnTop([26 * u, y * u], [33 * u, (y + Math.sign(i) * 2) * u], z0, P); vias.push(at(33, y + Math.sign(i) * 2, 0));
      const x = i * 5; traces += lineOnTop([x * u, 26 * u], [(x + Math.sign(i) * 2) * u, 33 * u], z0, P); vias.push(at(x + Math.sign(i) * 2, 33, 0));
    }
    out.push(line(traces, 'mid') + pointsAt(vias, P).map(([x, y]) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="1.2" fill="#ebe3d7" stroke="#6f6559" stroke-width=".6"/>`).join(''));
    const pin = (x, y, w, d) => solid(slabOf(pl(x, y, w, d, 0.3), z0, 2.4 * u, P, 2), solidTone('#d6cabb'), { line: 'mid', crease: 'none' });
    for (let i = -3; i <= 3; i++) { out.push(pin(-26, i * 5 - 1, 4, 2) + pin(i * 5 - 1, -26, 2, 4)); }
    out.push(solid(slabOf(pl(-23, -23, 46, 46, 2.5), z0, 7 * u, P, 6, 0.8), solidTone('#3B3530'), { crease: 'mid', inner: dots(pointsAt([at(-19, 19, 7)], P), 1.4, '#9a8f81') }));
    for (let i = -3; i <= 3; i++) { out.push(pin(22, i * 5 - 1, 4, 2) + pin(i * 5 - 1, 22, 2, 4)); }
    out.push(solid(slabOf(pl(-15, -15, 30, 30, 2), Z(7), 3 * u, P, 6, 0.6), solidTone('#d6cabb'), { crease: 'mid', inner: line(planOutline(pl(-12.5, -12.5, 25, 25, 1), Z(10), P), 'lo') }));
    const cells = (s) => {
      let svg = '';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const x = -10 + i * 5.2, y = -10 + j * 5.2, k = i * 4 + j;
        const v = 0.5 + 0.5 * Math.sin(s.t * (2 + (k % 5) * 0.7) + k * 1.9) + s.wave * Math.max(0, 1 - Math.abs((i + j) / 6 - s.front) * 3);
        svg += `<path d="${onTop([[x * u, y * u], [(x + 4.2) * u, y * u], [(x + 4.2) * u, (y + 4.2) * u], [x * u, (y + 4.2) * u]], Z(10), P, true)}" fill="${v > 0.75 ? '#f6cd82' : v > 0.45 ? '#e3c590' : '#bfb3a3'}" stroke="#6f6559" stroke-width=".45"/>`;
      }
      return svg;
    };
    return { env: env(hx, hy, Z(11)), layers: [...out, { live: 'cells', draw: cells }] };
  },
  state: () => ({ t: 0, wave: 0, front: 0, key: '' }),
  ping(s) { s.wave = 1; s.front = 0; },
  tick(s, dt) {
    s.t += dt; s.front += dt * 1.4; s.wave = Math.max(0, s.wave - dt * 0.8);
    const key = Math.floor(s.t * 10);
    if (key === s.key) return null;
    s.key = key; return { cells: true };
  },
};

// WEBHOOK (endpoint, notifier, outbox): a mailbox on a post. A delivery drops a letter through the
// slot and raises the red flag.
const webhook = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base, solid(cylinder(0, 0, 8 * u, z0, 2 * u, P, 24, 0.4), solidTone('#5F574E'), { crease: 'mid' })];
    out.push(solid(slabOf(pl(-3, -3, 6, 6, 1), Z(2), 26 * u, P, 3, 0.4), NEUTRAL));
    const door = planeX(16 * u, [[-8 * u, Z(30)], [8 * u, Z(30)], [8 * u, Z(41)], [6 * u, Z(44)], [0, Z(45.5)], [-6 * u, Z(44)], [-8 * u, Z(41)]], P);
    out.push(solid(slabOf(pl(-16, -10, 32, 20, 3), Z(28), 14 * u, P, 6, 0.8), toneOf(pal), { crease: 'lo' }));
    out.push(solid(slabOf(pl(-16, -8, 32, 16, 4), Z(42), 3 * u, P, 6, 0.6), toneOf(pal), { crease: 'lo' }));
    out.push(solid(slabOf(pl(-16, -5, 32, 10, 3.5), Z(45), 2 * u, P, 6, 0.6), toneOf(pal), { crease: 'lo', inner: line(lineOnTop([-6 * u, -2.5 * u], [6 * u, -2.5 * u], Z(47), P), 'hi', 1.8) }));
    out.push(line(door, 'hi', 1.1) + dots(pointsAt([at(16, 5.5, 36)], P), 1.3));
    const letter = (s) => {
      if (s.drop < 0) return '';
      const z = 62 - s.drop * 16;
      return z < 47 ? '' : solid(slabOf(pl(-6, -3.1, 12, 1.2, 0.3), Z(z - 9), 9 * u, P, 2), solidTone('#fbe5bd'), { line: 'hi' });
    };
    const flag = (s) => {
      const a = (s.up * Math.PI) / 2, piv = at(6, 10.6, 34), dir = [-Math.cos(a), 0, Math.sin(a)];
      const p = (t) => add(piv, mul(dir, t * u));
      return beam(p(0), p(13), [0, 1, 0], 1.4 * u, 1.8 * u, P, solidTone('#e5534b')) + beam(p(8), p(13), [0, 1, 0], 1.4 * u, 6 * u, P, solidTone('#e5534b')) + dots(pointsAt([piv], P), 1.2);
    };
    return { env: env(hx, hy, Z(50)), layers: [...out, { live: 'letter', draw: letter }, { live: 'flag', draw: flag }] };
  },
  state: () => ({ up: 0, hold: 0, drop: -1 }),
  ping(s) { s.hold = 2.5; if (s.drop < 0) s.drop = 0; },
  tick(s, dt) {
    s.hold = Math.max(0, s.hold - dt); const prev = s.up;
    s.up += ((s.hold > 0 ? 1 : 0) - s.up) * (1 - Math.exp(-(s.hold > 0 ? 7 : 2) * dt));
    if (s.drop >= 0) { s.drop += dt * 1.8; if (s.drop > 1) s.drop = -1; }
    return { flag: Math.abs(s.up - prev) > 0.002, letter: s.drop >= 0 || prev !== s.up };
  },
};

export const LOOKS = { gateway, queue, server, balancer, worker, database, cache, external, dlq, scheduler, llm, webhook, ...MORE_LOOKS };

// The look a block gets when it doesn't name one, inferred from its glyph. Only glyphs that clearly
// name a component are here (zap/check/clock-as-state stay plain boxes); `look: "box"` opts out.
export const GLYPH_LOOK = {
  ...MORE_GLYPHS,
  shield: 'gateway', 'shield-check': 'gateway', 'key-round': 'gateway', lock: 'gateway',
  inbox: 'queue', mail: 'queue', 'list-ordered': 'queue',
  server: 'server', container: 'server',
  balancer: 'balancer', split: 'balancer', network: 'balancer',
  bot: 'worker', cpu: 'worker', cog: 'worker',
  'credit-card': 'external', landmark: 'external', 'message-circle': 'external', globe: 'external',
  archive: 'dlq', trash: 'dlq', 'trash-2': 'dlq',
  'alarm-clock': 'scheduler', timer: 'scheduler', 'calendar-clock': 'scheduler',
  brain: 'llm', sparkles: 'llm',
  webhook: 'webhook', bell: 'webhook', send: 'webhook',
  'hard-drive': 'cache',
};
export const lookOf = (e) => {
  if (e.type !== 'block' && e.type !== 'db') return null;
  const name = e.look ?? (e.type === 'db' ? 'database' : e.art ? null : GLYPH_LOOK[e.glyph]); // art: a plain block wearing it
  return name && name !== 'box' && LOOKS[name] ? name : null;
};
