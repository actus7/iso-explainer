// iso-explainer · looks-more.js
// More looks, mostly for what lives INSIDE a service (controller, service, repository, validator,
// middleware, adapter) plus common infrastructure (storage, search, auth, monitor, stream, config).
// Same contract and style as looks.js: { build(e, P, pal) → { env, layers }, state(), ping(), tick() }.
import { slabOf, cylinder, insetPlan, planOutline, lineOnTop, onTop, segment, sideRing, pointsAt, ring, knurl, dotGrid } from './kit.js';
import { NEUTRAL, toneOf, solidTone, solid, line, stroke, glass, fillPath, dots, screw, add, beam, env, rig, planeX, gear, circle2 } from './looks-core.js';

const lamp = (P, p, r, color) => { const [[x, y]] = pointsAt([p], P); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(2)}" fill="${color}" stroke="#211e1b" stroke-width=".6"/>`; };
const ease = (v, target, k, dt) => v + (target - v) * (1 - Math.exp(-k * dt));
const PAPER = solidTone('#fbf7f0'), KRAFT = { top: '#f3dcb4', shade: ['#d9b783', '#e2c393', '#ead0a6', '#f0d9b1'] };
const DARK = solidTone('#3B3530'), IRON = solidTone('#5F574E'), RED = solidTone('#e5534b');

// CONTROLLER (endpoint, route handler): a reception counter with a glass window. Each request is
// stamped at the counter; a rejected one lights the red lamp.
const controller = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const seams = [-12, 4].map((y) => segment(at(22, y, 2), at(22, y, 16), P)).join('') + segment(at(-24, 26, 2), at(18, 26, 2), P);
    const out = [base, solid(slabOf(pl(-28, -26, 50, 52, 3), z0, 18 * u, P, 6, 0.8), toneOf(pal), { crease: 'lo', inner: line(seams, 'mid') })];
    out.push(solid(slabOf(pl(-30, -28, 56, 56, 3), Z(18), 3 * u, P, 6, 0.5), NEUTRAL, { crease: 'lo' }));
    for (const y of [-24, 20]) out.push(solid(slabOf(pl(-27, y, 4, 4, 0.8), Z(21), 24 * u, P, 3, 0.3), toneOf(pal)));
    out.push(glass(slabOf(pl(-26, -20, 2, 40, 0.4), Z(21), 23 * u, P, 3)));
    out.push(solid(slabOf(pl(-29, -26, 8, 52, 2), Z(45), 4 * u, P, 4, 0.5), toneOf(pal), { crease: 'lo', inner: line(segment(at(-21, -16, 47), at(-21, 16, 47), P), 'lo') }));
    out.push(solid(slabOf(pl(-14, 8, 16, 14, 1.5), Z(21), 2.5 * u, P, 4), NEUTRAL));
    for (let i = 0; i < 3; i++) out.push(solid(slabOf(pl(-12.5, 9.5, 13, 11, 0.4), Z(23.5 + i * 1.2), 1.2 * u, P, 2), PAPER, { line: 'mid', crease: 'none' }));
    out.push(solid(slabOf(pl(4, -22, 14, 10, 1), Z(21), 1.6 * u, P, 3), solidTone('#e5534b'), { line: 'mid', crease: 'none' }));
    const stamp = (s) => {
      const z = 23 + (1 - s.down) * 10;
      return solid(slabOf(pl(3, -8, 12, 10, 1.5), Z(z), 4 * u, P, 4, 0.4), DARK, { crease: 'mid' }) +
        solid(cylinder(9 * u, -3 * u, 2 * u, Z(z + 4), 8 * u, P, 14), NEUTRAL, { line: 'mid' }) +
        solid(cylinder(9 * u, -3 * u, 3.6 * u, Z(z + 12), 3.4 * u, P, 18, 0.6), toneOf(pal), { inner: line(knurl(9 * u, -3 * u, 3.6 * u, Z(z + 12), Z(z + 15.4), 18, P), 'lo') });
    };
    const light = (s) => lamp(P, at(-22, 0, 49), 2.2 * u + 0.4, s.red > 0 ? '#e5534b' : s.ok > 0 ? '#7fc278' : '#b8ad9f');
    return { env: env(hx, hy, Z(49)), layers: [...out, { live: 'stamp', draw: stamp }, { live: 'light', draw: light }] };
  },
  state: () => ({ down: 0, hit: 0, ok: 0, red: 0 }),
  ping(s, kind, failed) { s.hit = 0.35; if (failed) s.red = 1; else s.ok = 1; },
  tick(s, dt) {
    const prev = s.down, pr = [s.ok > 0, s.red > 0];
    s.hit = Math.max(0, s.hit - dt); s.down = ease(s.down, s.hit > 0.15 ? 1 : 0, s.hit > 0.15 ? 18 : 6, dt);
    s.ok = Math.max(0, s.ok - dt * 1.4); s.red = Math.max(0, s.red - dt * 0.9);
    const light = pr[0] !== (s.ok > 0) || pr[1] !== (s.red > 0);
    return Math.abs(s.down - prev) > 0.002 || light ? { stamp: true, light } : null;
  },
};

// SERVICE (business logic, use case): a workbench with a gearbox. The gears turn with `cpu`; a
// request spins them up; a vise holds the workpiece at the front.
const service = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base];
    for (const [x, y] of [[-26, -20], [-26, 16], [20, -20], [20, 16]]) out.push(solid(slabOf(pl(x, y, 4, 4, 0.8), z0, 20 * u, P, 3, 0.3), NEUTRAL));
    out.push(solid(slabOf(pl(-27, -21, 50, 42, 1.5), Z(6), 2 * u, P, 4), IRON, { crease: 'mid' }));
    out.push(solid(slabOf(pl(-22, -12, 14, 10, 1), Z(8), 8 * u, P, 3, 0.4), KRAFT, { inner: line(segment(at(-8, -9, 15), at(-8, -5, 15), P), 'hi', 1.4) }));
    out.push(solid(slabOf(pl(-30, -24, 56, 48, 3), Z(20), 4 * u, P, 6, 0.6), toneOf(pal), { crease: 'lo', inner: line(lineOnTop([-26 * u, 20 * u], [22 * u, 20 * u], Z(24), P), 'lo') }));
    out.push(solid(slabOf(pl(-24, -16, 22, 30, 2), Z(24), 22 * u, P, 6, 0.6), NEUTRAL, { crease: 'lo', inner: dots(pointsAt([at(-2, -12, 42), at(-2, 10, 42), at(-2, -12, 28), at(-2, 10, 28)], P), 1.1) }));
    for (const [x, y] of [[-20, -12], [-20, 10], [-6, -12], [-6, 10]]) out.push(screw(P, x * u, y * u, Z(46)));
    const gears = (s) => {
      const big = planeX(-1.8 * u, gear(-4 * u, Z(36), 7 * u, 12, s.rot), P), small = planeX(-1.8 * u, gear(7.6 * u, Z(31), 4.6 * u, 8, -s.rot * 1.5 + 0.3), P);
      return fillPath(big, '#ebe3d7') + fillPath(small, '#d6cabb') + fillPath(planeX(-1.6 * u, circle2(-4 * u, Z(36), 2 * u, 12), P), '#e5534b') +
        dots(pointsAt([at(-1.6, 7.6, 31)], P), 1.2);
    };
    const vise = solid(slabOf(pl(6, 4, 16, 6, 1), Z(24), 7 * u, P, 3, 0.4), IRON, { crease: 'mid' }) +
      solid(slabOf(pl(9, 10, 10, 5, 1), Z(24), 4 * u, P, 3), solidTone('#fbe5bd'), { line: 'hi' }) +
      solid(slabOf(pl(6, 15, 16, 6, 1), Z(24), 7 * u, P, 3, 0.4), IRON, { crease: 'mid' }) +
      beam([14 * u, 21 * u, Z(27.5)], [14 * u, 30 * u, Z(27.5)], [1, 0, 0], 1.6 * u, 1.6 * u, P, NEUTRAL) +
      beam([9 * u, 30 * u, Z(27.5)], [19 * u, 30 * u, Z(27.5)], [0, 1, 0], 1.8 * u, 1.8 * u, P, RED);
    return { env: env(hx, hy, Z(46)), layers: [...out, { live: 'gears', draw: gears }, vise] };
  },
  state: () => ({ rot: 0, boost: 0 }),
  ping(s) { s.boost = 1; },
  tick(s, dt, e) {
    const cpu = e?.cpu >= 0 ? e.cpu : 0.3;
    s.boost = Math.max(0, s.boost - dt * 1.2); s.rot += dt * (0.4 + cpu * 2.6 + s.boost * 3);
    return { gears: true };
  },
};

// REPOSITORY (data access, DAO, ORM): a filing cabinet with a ledger on top. Each query pulls out
// the next drawer, files raised.
const ROWS = [[4, 14], [17, 27], [30, 40]];
const repository = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    let faces = '';
    for (const [za, zb] of ROWS) {
      faces += line(planeX(12 * u, [[-18 * u, Z(za)], [18 * u, Z(za)], [18 * u, Z(zb)], [-18 * u, Z(zb)]], P), 'mid') +
        line(segment(at(12, -4, zb - 3), at(12, 4, zb - 3), P), 'hi', 1.7) +
        line(planeX(12 * u, [[-3 * u, Z(za + 2)], [3 * u, Z(za + 2)], [3 * u, Z(za + 4.5)], [-3 * u, Z(za + 4.5)]], P), 'lo');
    }
    const out = [base, solid(slabOf(pl(-24, -22, 36, 44, 2), z0, 44 * u, P, 6, 0.8), toneOf(pal), { crease: 'lo', inner: faces })];
    out.push(solid(slabOf(pl(-20, -16, 22, 28, 1.5), Z(44), 4 * u, P, 4, 0.4), solidTone('#a9c5e8'), { inner: line(lineOnTop([-17 * u, -16 * u], [-17 * u, 12 * u], Z(48), P), 'mid') }));
    out.push(solid(slabOf(pl(-19, -15, 20, 26, 1), Z(48), 1.4 * u, P, 3), PAPER, { line: 'mid', crease: 'none' }));
    out.push(beam([-12 * u, -8 * u, Z(50)], [-2 * u, 6 * u, Z(50.5)], [0, 0, 1], 1.4 * u, 1.4 * u, P, DARK));
    const drawer = (s) => {
      const [za, zb] = ROWS[s.row], o = s.out * 16;
      if (o < 0.3) return '';
      let files = '';
      for (let i = 0; i < 4; i++) files += solid(slabOf(pl(13 + o - 14 + i * 3.2, -14, 0.9, 28, 0.2), Z(za + 1), (zb - za + (i === 1 ? 4 : 1)) * u, P, 2), i === 1 ? solidTone('#fbe5bd') : PAPER, { line: 'mid', crease: 'none' });
      return solid(slabOf(pl(12 + o - 16, -18, 16, 36, 1), Z(za), (zb - za - 2) * u, P, 3, 0.4), NEUTRAL, { crease: 'lo' }) + files +
        solid(slabOf(pl(12 + o, -18, 1.6, 36, 0.5), Z(za), (zb - za) * u, P, 3), toneOf(pal), { inner: line(segment(at(13.6 + o, -4, zb - 3), at(13.6 + o, 4, zb - 3), P), 'hi', 1.7) });
    };
    return { env: env(hx, hy, Z(51)), layers: [...out, { live: 'drawer', draw: drawer }] };
  },
  state: () => ({ row: 0, out: 0, hold: 0 }),
  ping(s) { if (s.out < 0.1) s.row = (s.row + 1) % ROWS.length; s.hold = 0.7; },
  tick(s, dt) {
    s.hold = Math.max(0, s.hold - dt); const prev = s.out;
    s.out = ease(s.out, s.hold > 0 ? 1 : 0, s.hold > 0 ? 9 : 5, dt);
    return Math.abs(s.out - prev) > 0.002 ? { drawer: true } : null;
  },
};

// VALIDATOR (schema, guard, policy check): a gauge gate. Each request is a token that slides through
// the gauge; a rejected one is pushed off into the reject tray and the lamp turns red.
const validator = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base, solid(slabOf(pl(-36, -6, 72, 12, 2), z0, 6 * u, P, 6, 0.5), NEUTRAL, { crease: 'lo', inner: line(lineOnTop([-34 * u, 0], [34 * u, 0], Z(6), P), 'lo') })];
    out.push(solid(slabOf(pl(-14, -30, 22, 14, 2), z0, 6 * u, P, 4, 0.5), solidTone('#f7c9c2'), { crease: 'lo', inner: fillPath(planOutline(insetPlan(pl(-14, -30, 22, 14, 2), 2.4 * u), Z(6), P), '#d6cabb', 'mid') }));
    out.push(solid(slabOf(pl(-4, -12, 6, 4, 0.8), Z(6), 26 * u, P, 3, 0.4), toneOf(pal)));
    const token = (s) => {
      if (s.x < -60) return '';
      const x = s.x, y = s.off * -18, z = 6 - s.off * 2;
      return solid(slabOf(pl(x - 4, y - 4, 8, 8, 2), Z(z), 5 * u, P, 4, 0.5), s.bad ? solidTone('#ec7a6f') : solidTone('#fbe5bd'), { line: 'hi' });
    };
    const frontPost = solid(slabOf(pl(-4, 8, 6, 4, 0.8), Z(6), 26 * u, P, 3, 0.4), toneOf(pal));
    const bar = solid(slabOf(pl(-6, -14, 10, 28, 2), Z(32), 5 * u, P, 4, 0.6), NEUTRAL, { crease: 'lo', inner: line(lineOnTop([2 * u, -11 * u], [2 * u, 11 * u], Z(37), P), 'lo') }) +
      solid(slabOf(pl(-3, -12, 4, 7, 1), Z(37), 2 * u, P, 3), DARK) + solid(slabOf(pl(-3, 5, 4, 7, 1), Z(37), 2 * u, P, 3), DARK);
    const lamps = (s) => lamp(P, at(-1, -8.5, 39.5), 1.8 * u + 0.3, s.red > 0 ? '#e5534b' : '#8a8076') + lamp(P, at(-1, 8.5, 39.5), 1.8 * u + 0.3, s.ok > 0 ? '#7fc278' : '#8a8076');
    const pusher = (s) => beam([-1 * u, 14 * u, Z(10)], [-1 * u, (14 - s.off * 12) * u, Z(10)], [1, 0, 0], 3 * u, 3 * u, P, IRON);
    return { env: env(hx, hy, Z(40)), layers: [...out, { live: 'token', draw: token }, frontPost, { live: 'pusher', draw: pusher }, bar, { live: 'lamps', draw: lamps }] };
  },
  state: () => ({ x: -99, off: 0, bad: false, ok: 0, red: 0 }),
  ping(s, kind, failed) { if (s.x > -60 && s.x < 30) return; s.x = -34; s.off = 0; s.bad = !!failed; },
  tick(s, dt) {
    if (s.x < -60 && s.ok <= 0 && s.red <= 0) return null;
    if (s.x >= -60) {
      if (s.bad && s.x > -2) { s.off = Math.min(1, s.off + dt * 3); if (s.off >= 1 && s.red <= 0) s.red = 1; if (s.off >= 1) s.x = -99; }
      else { s.x += dt * 34; if (s.x > -2 && !s.bad && s.ok <= 0) s.ok = 1; if (s.x > 36) s.x = -99; }
    }
    s.ok = Math.max(0, s.ok - dt * 1.1); s.red = Math.max(0, s.red - dt * 0.8);
    return { token: true, pusher: true, lamps: true };
  },
};

// MIDDLEWARE (filter, interceptor, pipeline step): an inline filter canister on a duct. Each request
// passes through: the pressure needle kicks, and stays red on a rejected one.
const middleware = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base];
    for (const x of [-26, 22]) out.push(solid(slabOf(pl(x, -6, 4, 12, 1), z0, 10 * u, P, 3, 0.4), toneOf(pal), { crease: 'lo' }));
    const duct = (a, b) => beam([a * u, 0, Z(15)], [b * u, 0, Z(15)], [0, 1, 0], 11 * u, 10 * u, P, NEUTRAL);
    out.push(duct(-38, -12));
    for (const x of [-34, -14]) out.push(beam([x * u, 0, Z(15)], [(x + 2) * u, 0, Z(15)], [0, 1, 0], 14 * u, 13 * u, P, toneOf(pal)));
    out.push(solid(cylinder(0, 0, 12 * u, Z(12), 6 * u, P, 32, 0.5), IRON, { crease: 'mid' }));
    out.push(solid(cylinder(0, 0, 10.5 * u, Z(18), 22 * u, P, 32, 0.6), toneOf(pal), { crease: 'lo', inner: line(ring(0, 0, 10.6 * u, Z(26), P) + ring(0, 0, 10.6 * u, Z(32), P), 'lo') }));
    out.push(solid(cylinder(0, 0, 11.5 * u, Z(40), 3 * u, P, 32, 0.5), NEUTRAL, { crease: 'lo' }));
    out.push(solid(cylinder(0, 0, 4 * u, Z(43), 4 * u, P, 18, 0.5), NEUTRAL, { inner: line(knurl(0, 0, 4 * u, Z(43), Z(47), 18, P), 'lo') }));
    const after = duct(12, 38) + [14, 32].map((x) => beam([x * u, 0, Z(15)], [(x + 2) * u, 0, Z(15)], [0, 1, 0], 14 * u, 13 * u, P, toneOf(pal))).join('');
    const arrows = line([-30, 24].map((x) => onTop([[(x - 2) * u, -3 * u], [(x + 2) * u, 0], [(x - 2) * u, 3 * u]], Z(20), P)).join(''), 'mid', 1);
    const dialC = at(10.5, 0, 30);
    const dial = fillPath(sideRing(dialC, 5.4 * u, 'x', P, 24), '#fbf7f0', 'hi');
    const needle = (s) => {
      const a = -0.9 + s.p * 1.8;
      return stroke(segment(dialC, add(dialC, [0, Math.sin(a) * 4.4 * u, Math.cos(a) * 4.4 * u]), P), s.red > 0 ? '#e5534b' : '#3B3530', 1.4) + dots(pointsAt([dialC], P), 1.2);
    };
    return { env: env(hx, hy, Z(47)), layers: [...out, dial, { live: 'needle', draw: needle }, after, arrows] };
  },
  state: () => ({ p: 0.2, kick: 0, red: 0 }),
  ping(s, kind, failed) { s.kick = 1; if (failed) s.red = 1.2; },
  tick(s, dt) {
    const prev = s.p; s.kick = Math.max(0, s.kick - dt * 1.6); s.red = Math.max(0, s.red - dt);
    s.p = ease(s.p, 0.2 + s.kick * 0.7, 8, dt);
    return Math.abs(s.p - prev) > 0.002 || s.red > 0 ? { needle: true } : null;
  },
};

// ADAPTER (client, gateway to another API, driver, port): a plug and a socket. The plug goes in when
// traffic flows and the socket lamp lights; a failure pops it out with a red flash.
const adapter = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const slots = [-6, 4].map((y) => fillPath(planeX(-14 * u, [[y * u, Z(14)], [(y + 2.4) * u, Z(14)], [(y + 2.4) * u, Z(22)], [y * u, Z(22)]], P), '#2F2B27', 'mid')).join('');
    const out = [base, solid(slabOf(pl(-32, -16, 18, 32, 3), z0, 34 * u, P, 6, 0.8), toneOf(pal), { crease: 'lo', inner: line(planeX(-14 * u, [[-12 * u, Z(8)], [12 * u, Z(8)], [12 * u, Z(28)], [-12 * u, Z(28)]], P), 'lo') + slots })];
    out.push(solid(slabOf(pl(-34, -18, 22, 36, 3), Z(34), 3 * u, P, 6, 0.5), NEUTRAL, { crease: 'lo' }));
    for (const [x, y] of [[-30, -14], [-30, 14], [-16, -14], [-16, 14]]) out.push(screw(P, x * u, y * u, Z(37)));
    out.push(solid(slabOf(pl(18, 6, 14, 14, 2), z0, 10 * u, P, 4, 0.6), DARK, { crease: 'mid', inner: line(lineOnTop([21 * u, 9 * u], [29 * u, 9 * u], Z(10), P), 'lo') }));
    const plug = (s) => {
      const px = -14 + (1 - s.in) * 10, c = (x, y, z) => [x * u, y * u, Z(z)];
      let svg = '';
      for (const y of [-4.8, 5.2]) svg += beam(c(px - 4, y, 18), c(px + 1, y, 18), [0, 1, 0], 1.6 * u, 5 * u, P, solidTone('#d6cabb'));
      svg += solid(slabOf(pl(px, -9, 14, 18, 3), Z(11), 14 * u, P, 6, 0.8), NEUTRAL, { crease: 'lo', inner: line(planeX((px + 14) * u, [[-6 * u, Z(15)], [6 * u, Z(15)], [6 * u, Z(21)], [-6 * u, Z(21)]], P), 'faint') });
      svg += beam(c(px + 14, 0, 18), c(px + 22, 0, 16), [0, 1, 0], 4 * u, 4 * u, P, DARK) + beam(c(px + 22, 0, 16), c(25, 13, 10), [0, 0, 1], 4 * u, 4 * u, P, DARK);
      return svg;
    };
    const light = (s) => lamp(P, at(-23, 0, 37), 2.2 * u + 0.4, s.red > 0 ? '#e5534b' : s.in > 0.9 ? '#7fc278' : '#b8ad9f');
    return { env: env(hx, hy, Z(38)), layers: [...out, { live: 'plug', draw: plug }, { live: 'light', draw: light }] };
  },
  state: () => ({ in: 0, hold: 0, red: 0 }),
  ping(s, kind, failed) { if (failed) { s.red = 1; s.hold = 0; } else s.hold = 3; },
  tick(s, dt) {
    const prev = s.in; s.hold = Math.max(0, s.hold - dt); s.red = Math.max(0, s.red - dt * 1.2);
    s.in = ease(s.in, s.hold > 0 && s.red <= 0 ? 1 : 0, 7, dt);
    return Math.abs(s.in - prev) > 0.002 || s.red > 0 ? { plug: true, light: true } : null;
  },
};

// STORAGE (object store, bucket, blob, file storage): crates stacked on a pallet. Each upload lowers
// a new crate onto the stack; `items` sets how many are stored.
const CRATES = [[-18, -18, 0], [4, -18, 0], [-18, 4, 0], [4, 4, 0], [-18, -18, 1], [4, -18, 1], [-18, 4, 1]];
const crate = (P, u, Z, x, y, z, tone) => {
  const s = slabOf({ x: x * u, y: y * u, w: 20 * u, d: 20 * u, r: 1.2 * u }, Z(z), 15 * u, P, 3, 0.4);
  const planks = segment([(x + 20) * u, y * u, Z(z + 5)], [(x + 20) * u, (y + 20) * u, Z(z + 5)], P) + segment([(x + 20) * u, y * u, Z(z + 10)], [(x + 20) * u, (y + 20) * u, Z(z + 10)], P) +
    segment([x * u, (y + 20) * u, Z(z + 5)], [(x + 20) * u, (y + 20) * u, Z(z + 5)], P) + segment([x * u, (y + 20) * u, Z(z + 10)], [(x + 20) * u, (y + 20) * u, Z(z + 10)], P);
  return solid(s, tone, { crease: 'lo', inner: line(planks, 'lo') + line(lineOnTop([(x + 3) * u, (y + 3) * u], [(x + 17) * u, (y + 17) * u], Z(z + 15), P), 'faint') });
};
const storage = {
  build(e, P, pal) {
    const { u, z0, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base];
    for (const y of [-24, -2, 20]) out.push(solid(slabOf(pl(-26, y, 52, 5, 0.6), z0, 3 * u, P, 3), KRAFT, { line: 'mid' }));
    out.push(solid(slabOf(pl(-26, -24, 52, 50, 1), Z(3), 2 * u, P, 3), KRAFT, { crease: 'lo', inner: line([-14, 0, 14].map((x) => lineOnTop([x * u, -24 * u], [x * u, 26 * u], Z(5), P)).join(''), 'faint') }));
    const n = Math.max(2, Math.min(CRATES.length - 1, e.items ?? 5));
    for (let i = 0; i < n; i++) { const [x, y, l] = CRATES[i]; out.push(crate(P, u, Z, x, y, 5 + l * 15, i % 3 === 1 ? toneOf(pal) : KRAFT)); }
    const next = CRATES[n];
    const drop = (s) => {
      if (s.t < 0) return '';
      const z = 5 + next[2] * 15 + Math.max(0, 1 - s.t) * 26, o = Math.min(1, s.t * 3, (1.6 - s.t) * 4);
      return `<g opacity="${o.toFixed(2)}">${crate(P, u, Z, next[0], next[1], z, toneOf(pal))}</g>`;
    };
    return { env: env(hx, hy, Z(5 + 30 + 4)), layers: [...out, { live: 'drop', draw: drop }] };
  },
  state: () => ({ t: -1 }),
  ping(s) { if (s.t < 0) s.t = 0; },
  tick(s, dt) {
    if (s.t < 0) return null;
    s.t += dt * 1.3; if (s.t > 1.6) s.t = -1; // lands at 1, rests on the stack, then clears
    return { drop: true };
  },
};

// SEARCH (index, full-text, lookup): a rotary card index under a magnifier. A query turns the index
// and swings the lens over the card it found.
const search = {
  build(e, P, pal) {
    const { u, z0, at, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base, solid(cylinder(-4 * u, 0, 24 * u, z0, 8 * u, P, 48, 0.8), toneOf(pal), { crease: 'lo' })];
    out.push(solid(cylinder(-4 * u, 0, 21 * u, Z(8), 3 * u, P, 48, 0.5), NEUTRAL, { crease: 'lo', inner: line(ring(-4 * u, 0, 7 * u, Z(11), P), 'lo') }));
    out.push(solid(cylinder(22 * u, -22 * u, 2.4 * u, z0, 44 * u, P, 14), IRON, { line: 'mid' }));
    const cards = (s) => {
      const list = [];
      for (let i = 0; i < 14; i++) { const a = s.rot + (i / 14) * Math.PI * 2; list.push([a, Math.sin(a)]); }
      list.sort((p, q) => (Math.cos(p[0]) + Math.sin(p[0])) - (Math.cos(q[0]) + Math.sin(q[0])));
      return list.map(([a], k) => {
        const r0 = 8, r1 = 19, c = (r, z) => [-4 * u + Math.cos(a) * r * u, Math.sin(a) * r * u, Z(z)];
        return beam(c(r0, 15.5), c(r1, 15.5), [0, 0, 1], 0.9 * u, 9 * u, P, k === 13 && s.hit > 0 ? solidTone('#fbe5bd') : PAPER);
      }).join('');
    };
    const lens = (s) => {
      const a = 2.35 - s.swing * 0.8, piv = [22 * u, -22 * u, Z(44)], tip = [22 * u + Math.cos(a) * 26 * u, -22 * u + Math.sin(a) * 26 * u, Z(30)];
      const rr = 8 * u;
      return beam(piv, tip, [0, 0, 1], 2 * u, 2 * u, P, IRON) +
        `<path d="${ring(tip[0], tip[1], rr, tip[2], P, 28)}" fill="#ffffff" opacity=".35"/>` +
        line(ring(tip[0], tip[1], rr + 1.6 * u, tip[2], P, 28), 'hi', 1.6) + line(ring(tip[0], tip[1], rr, tip[2], P, 28), 'mid') +
        solid(cylinder(22 * u, -22 * u, 4 * u, Z(42), 4 * u, P, 16), NEUTRAL);
    };
    return { env: env(hx, hy, Z(48)), layers: [...out, { live: 'cards', draw: cards }, { live: 'lens', draw: lens }] };
  },
  state: () => ({ rot: 0, spin: 0, swing: 0, hit: 0 }),
  ping(s) { s.spin = 3; s.hit = 1.2; },
  tick(s, dt) {
    s.spin = ease(s.spin, 0.05, 1.8, dt); s.rot += dt * s.spin; s.hit = Math.max(0, s.hit - dt);
    const prev = s.swing; s.swing = ease(s.swing, s.hit > 0 ? 1 : 0, 5, dt);
    return { cards: true, lens: Math.abs(s.swing - prev) > 0.002 };
  },
};

// AUTH (identity, login, token issuer, IAM): a key board with hanging keys and a badge reader.
// Each request taps a badge on the reader; green when it is accepted, red when refused.
const auth = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base, solid(slabOf(pl(-32, -28, 6, 56, 2), z0, 44 * u, P, 6, 0.6), toneOf(pal), { crease: 'lo' })];
    for (let i = 0; i < 4; i++) {
      const y = -20 + i * 12, hook = at(-26, y, 38);
      out.push(beam(hook, add(hook, [2.4 * u, 0, 0]), [0, 1, 0], 1 * u, 1 * u, P, IRON));
      out.push(line(sideRing(add(hook, [2.4 * u, 0, -3.4 * u]), 3 * u, 'x', P, 16), 'hi', 1.1));
      out.push(beam(add(hook, [2.4 * u, 0, -6.4 * u]), add(hook, [2.4 * u, 0, -18 * u]), [0, 1, 0], 2.2 * u, 1 * u, P, i === 1 ? solidTone('#f6cd82') : solidTone('#d6cabb')));
      for (const dz of [-14, -17]) out.push(beam(add(hook, [2.4 * u, 1 * u, dz * u]), add(hook, [2.4 * u, 3 * u, dz * u]), [1, 0, 0], 1 * u, 1.6 * u, P, i === 1 ? solidTone('#f6cd82') : solidTone('#d6cabb')));
    }
    out.push(solid(slabOf(pl(6, -8, 14, 16, 2), z0, 26 * u, P, 6, 0.6), NEUTRAL, { crease: 'lo', inner: line(segment(at(20, -4, 6), at(20, 4, 6), P), 'lo') }));
    const head = solid(slabOf(pl(4, -10, 18, 20, 3), Z(26), 5 * u, P, 6, 0.6), toneOf(pal), { crease: 'lo', inner: fillPath(planOutline(insetPlan(pl(4, -10, 18, 20, 3), 3 * u), Z(31), P), '#2F2B27', 'mid') });
    const card = (s) => {
      const z = 31.5 + (1 - s.tap) * 12;
      return solid(slabOf(pl(7, -7, 12, 14, 1.4), Z(z), 1.2 * u, P, 3), solidTone('#a9c5e8'), { line: 'hi', inner: line(lineOnTop([9 * u, -4 * u], [9 * u, 3 * u], Z(z + 1.2), P), 'mid') });
    };
    const light = (s) => lamp(P, at(22, 7, 29), 1.8 * u + 0.4, s.red > 0 ? '#e5534b' : s.ok > 0 ? '#7fc278' : '#b8ad9f');
    return { env: env(hx, hy, Z(46)), layers: [...out, head, { live: 'card', draw: card }, { live: 'light', draw: light }] };
  },
  state: () => ({ tap: 0, hit: 0, ok: 0, red: 0 }),
  ping(s, kind, failed) { s.hit = 0.5; if (failed) s.red = 1; else s.ok = 1; },
  tick(s, dt) {
    const prev = s.tap; s.hit = Math.max(0, s.hit - dt);
    s.tap = ease(s.tap, s.hit > 0.2 ? 1 : 0, 10, dt); s.ok = Math.max(0, s.ok - dt * 1.3); s.red = Math.max(0, s.red - dt * 0.9);
    return Math.abs(s.tap - prev) > 0.002 || s.ok > 0 || s.red > 0 ? { card: true, light: true } : null;
  },
};

// MONITOR (observability, metrics, logs, alerting, dashboard): a screen on a stand with a live chart
// and a beacon on top that turns red when something fails.
const monitor = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base, solid(slabOf(pl(-16, -14, 20, 28, 3), z0, 3 * u, P, 6, 0.6), toneOf(pal), { crease: 'lo' })];
    out.push(solid(slabOf(pl(-9, -4, 6, 8, 1), Z(3), 12 * u, P, 3, 0.4), NEUTRAL));
    out.push(solid(slabOf(pl(-12, -32, 7, 64, 2), Z(13), 34 * u, P, 6, 0.6), DARK, { crease: 'mid' }));
    out.push(fillPath(planeX(-4.9 * u, [[-29 * u, Z(16)], [29 * u, Z(16)], [29 * u, Z(44)], [-29 * u, Z(44)]], P), '#2F2B27', 'mid'));
    out.push(stroke(planeX(-4.8 * u, [[-27 * u, Z(30)], [27 * u, Z(30)]], P, false), '#4A433C', 0.6) + stroke(planeX(-4.8 * u, [[-27 * u, Z(23)], [27 * u, Z(23)]], P, false), '#4A433C', 0.6));
    out.push(solid(slabOf(pl(14, -12, 18, 26, 2), z0, 3 * u, P, 4, 0.4), NEUTRAL, { inner: dots(dotGrid(17 * u, -9 * u, 4, 6, 4 * u, Z(3), P), 0.9 * u + 0.2, '#8a8076') }));
    const chart = (s) => {
      const pts = s.vals.map((v, i) => [-26 + i * (52 / (s.vals.length - 1)), 18 + v * 22]);
      let bars = '';
      for (let i = 0; i < 6; i++) { const v = s.vals[s.vals.length - 6 + i]; bars += stroke(planeX(-4.8 * u, [[(6 + i * 3.8) * u, Z(17)], [(6 + i * 3.8) * u, Z(17 + v * 7)]], P, false), '#f6cd82', 1.6); }
      return stroke(planeX(-4.8 * u, pts.map(([y, z]) => [y * u, Z(z)]), P, false), '#9fd08f', 1.2) + bars;
    };
    const beacon = (s) => solid(cylinder(-8.5 * u, 0, 3.4 * u, Z(47), 2 * u, P, 16), IRON, { line: 'mid' }) +
      solid(cylinder(-8.5 * u, 0, 2.6 * u, Z(49), 5 * u, P, 16, 0.8), solidTone(s.red > 0 ? '#e5534b' : '#9fd08f'), { line: 'hi', crease: 'none' });
    return { env: env(hx, hy, Z(54)), layers: [...out, { live: 'chart', draw: chart }, { live: 'beacon', draw: beacon }] };
  },
  state: () => ({ vals: Array.from({ length: 14 }, (_, i) => 0.35 + 0.15 * Math.sin(i * 1.3)), t: 0, red: 0, spike: 0, wasRed: false }),
  ping(s, kind, failed) { s.spike = 1; if (failed) s.red = 2; },
  tick(s, dt, e) {
    s.t += dt; s.red = Math.max(0, s.red - dt); s.spike = Math.max(0, s.spike - dt * 2);
    const red = s.red > 0, beacon = red !== s.wasRed; s.wasRed = red;
    if (s.t < 0.35) return beacon ? { beacon: true } : null;
    s.t = 0;
    const cpu = e?.cpu >= 0 ? e.cpu : 0.4;
    s.vals = [...s.vals.slice(1), Math.max(0.05, Math.min(1, cpu * 0.7 + 0.15 * Math.random() + s.spike * 0.3))];
    return { chart: true, beacon };
  },
};

// STREAM (event bus, pub/sub, topic, Kafka): a broadcast hub. Events enter the drum and leave on every
// outlet at once; the mast's rings pulse with each one.
const OUTS = [[34, 0], [0, 34], [24, 24]];
const stream = {
  build(e, P, pal) {
    const { u, z0, at, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const out = [base, beam([-38 * u, 0, Z(10)], [-12 * u, 0, Z(10)], [0, 1, 0], 7 * u, 7 * u, P, NEUTRAL)];
    out.push(solid(cylinder(0, 0, 14 * u, z0, 26 * u, P, 36, 0.8), toneOf(pal), { crease: 'lo', inner: line(ring(0, 0, 14.1 * u, Z(8), P) + ring(0, 0, 14.1 * u, Z(18), P), 'lo') }));
    out.push(solid(cylinder(0, 0, 15 * u, Z(26), 3 * u, P, 36, 0.5), NEUTRAL, { crease: 'lo' }));
    out.push(solid(cylinder(0, 0, 1.6 * u, Z(29), 22 * u, P, 12), IRON, { line: 'mid' }));
    const ducts = OUTS.map(([x, y]) => beam([x * 0.36 * u, y * 0.36 * u, Z(10)], [x * u, y * u, Z(10)], [0, 0, 1], 6 * u, 6 * u, P, NEUTRAL) +
      solid(cylinder(x * u, y * u, 4.4 * u, z0, 14 * u, P, 18, 0.5), toneOf(pal), { crease: 'lo' })).join('');
    const pulses = (s) => s.rings.map((r) => r < 1 ? `<g opacity="${(1 - r).toFixed(2)}">${line(ring(0, 0, (3 + r * 12) * u, Z(47 + r * 4), P, 28), 'mid', 1.1)}</g>` : '').join('') +
      solid(cylinder(0, 0, 3 * u, Z(51), 3 * u, P, 14), s.rings.some((r) => r < 0.3) ? solidTone('#f6cd82') : NEUTRAL, { line: 'hi' });
    const packets = (s) => s.pk.map((t) => OUTS.map(([x, y]) => { const k = 0.4 + t * 0.55, c = [x * k * u, y * k * u, Z(13.5)]; return beam(add(c, [-2 * u, 0, 0]), add(c, [2 * u, 0, 0]), [0, 1, 0], 4 * u, 3 * u, P, solidTone('#f6cd82')); }).join('')).join('');
    return { env: env(hx, hy, Z(54)), layers: [...out, { live: 'pulses', draw: pulses }, { live: 'packets', draw: packets }, ducts] };
  },
  state: () => ({ rings: [], pk: [] }),
  ping(s) { s.rings.push(0); s.pk.push(0); },
  tick(s, dt) {
    if (!s.rings.length && !s.pk.length) return null;
    s.rings = s.rings.map((r) => r + dt * 1.2).filter((r) => r < 1);
    s.pk = s.pk.map((t) => t + dt * 1.4).filter((t) => t < 1);
    return { pulses: true, packets: true };
  },
};

// CONFIG (settings, feature flags, secrets, environment): a control panel of toggle switches with
// indicator lamps. A change flips a switch.
const config = {
  build(e, P, pal) {
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
    const vents = [-16, -8, 0, 8].map((y) => segment(at(22, y, 5), at(22, y + 5, 5), P)).join('');
    const out = [base, solid(slabOf(pl(-28, -28, 50, 56, 3), z0, 14 * u, P, 6, 0.8), toneOf(pal), { crease: 'lo', inner: line(vents, 'mid') })];
    out.push(solid(slabOf(pl(-26, -26, 46, 52, 2), Z(14), 2 * u, P, 6, 0.5), NEUTRAL, { crease: 'lo', inner: line(planOutline(insetPlan(pl(-26, -26, 46, 52, 2), 3 * u), Z(16), P), 'faint') }));
    for (const y of [-18, -6, 6, 18]) out.push(solid(slabOf(pl(-14, y - 3.5, 9, 7, 1.2), Z(16), 2.4 * u, P, 3), IRON, { crease: 'mid' }));
    out.push(line(lineOnTop([6 * u, -20 * u], [6 * u, 20 * u], Z(16), P), 'hi', 1.8) + line(lineOnTop([14 * u, -20 * u], [14 * u, 20 * u], Z(16), P), 'hi', 1.8));
    const switches = (s) => {
      let svg = '';
      [-18, -6, 6, 18].forEach((y, i) => {
        const a = (s.pos[i] * 2 - 1) * 0.6, c = [-9.5 * u, y * u, Z(18.4)];
        svg += beam(c, add(c, [Math.sin(a) * 9 * u, 0, Math.cos(a) * 9 * u]), [0, 1, 0], 1.8 * u, 1.8 * u, P, NEUTRAL) +
          solid(cylinder(c[0] + Math.sin(a) * 9 * u, y * u, 1.8 * u, c[2] + Math.cos(a) * 9 * u - 1 * u, 2.4 * u, P, 12), RED, { line: 'mid' }) +
          lamp(P, at(-20, y, 16), 1.5 * u + 0.3, s.on[i] ? '#7fc278' : '#b8ad9f');
      });
      const knob = (x, v) => solid(slabOf(pl(x - 2.5, -20 + v * 36, 5, 4, 1), Z(16), 4 * u, P, 3), toneOf(pal), { line: 'hi' });
      return svg + knob(6, s.k1) + knob(14, s.k2);
    };
    return { env: env(hx, hy, Z(30)), layers: [...out, { live: 'switches', draw: switches }] };
  },
  state: () => ({ on: [true, false, true, true], pos: [1, 0, 1, 1], k1: 0.3, k2: 0.7, next: 0, t: 0 }),
  ping(s) { s.on[s.next] = !s.on[s.next]; s.next = (s.next + 1) % 4; },
  tick(s, dt) {
    let moved = false;
    s.pos = s.pos.map((p, i) => { const q = ease(p, s.on[i] ? 1 : 0, 10, dt); if (Math.abs(q - p) > 0.002) moved = true; return q; });
    s.t += dt; const k1 = 0.5 + 0.35 * Math.sin(s.t * 0.4), k2 = 0.5 + 0.35 * Math.cos(s.t * 0.27);
    if (Math.abs(k1 - s.k1) > 0.01 || Math.abs(k2 - s.k2) > 0.01) { s.k1 = k1; s.k2 = k2; moved = true; }
    return moved ? { switches: true } : null;
  },
};

export const MORE_LOOKS = { controller, service, repository, validator, middleware, adapter, storage, search, auth, monitor, stream, config };

// Glyph → look for the looks above (merged into GLYPH_LOOK in looks.js).
export const MORE_GLYPHS = {
  code: 'controller', 'code-xml': 'controller', braces: 'controller', route: 'controller', 'square-code': 'controller', 'door-open': 'controller',
  workflow: 'service', puzzle: 'service', component: 'service', blocks: 'service', wrench: 'service', hammer: 'service', 'git-branch': 'service',
  folder: 'repository', 'folder-open': 'repository', files: 'repository', 'file-text': 'repository', 'book-open': 'repository', library: 'repository', table: 'repository',
  'list-checks': 'validator', 'check-check': 'validator', 'file-check': 'validator', scale: 'validator', 'scan-line': 'validator',
  funnel: 'middleware', layers: 'middleware', 'git-merge': 'middleware',
  plug: 'adapter', 'plug-2': 'adapter', 'plug-zap': 'adapter', cable: 'adapter', link: 'adapter', 'arrow-left-right': 'adapter', unplug: 'adapter',
  package: 'storage', boxes: 'storage', cloud: 'storage', 'cloud-upload': 'storage', 'folder-archive': 'storage', warehouse: 'storage', 'image': 'storage',
  search: 'search', 'scan-search': 'search', 'text-search': 'search', 'file-search': 'search',
  fingerprint: 'auth', 'user-check': 'auth', 'id-card': 'auth', 'badge-check': 'auth', key: 'auth', 'user-round-check': 'auth',
  activity: 'monitor', gauge: 'monitor', 'chart-line': 'monitor', 'chart-column': 'monitor', monitor: 'monitor', eye: 'monitor', radar: 'monitor',
  radio: 'stream', rss: 'stream', megaphone: 'stream', 'share-2': 'stream', 'satellite-dish': 'stream',
  settings: 'config', 'settings-2': 'config', 'sliders-horizontal': 'config', 'sliders-vertical': 'config', 'toggle-left': 'config', 'toggle-right': 'config', flag: 'config',
};
