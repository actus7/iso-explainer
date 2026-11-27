// A course-specific look: a receipt printer (for an invoice / fiscal-note emitter).
// Declared in the course with  "looks": ["./looks/impressora.mjs"]  and used with  "look": "impressora".
// No imports: the toolkit arrives as the argument. See references/looks.md → "Criar um look".
export default ({ kit, core }) => {
  const { slabOf, cylinder, segment, lineOnTop, pointsAt } = kit;
  const { NEUTRAL, toneOf, solidTone, solid, line, dots, env, rig, planeX } = core;
  const PAPER = solidTone('#fbf7f0');

  const impressora = {
    build(e, P, pal) {
      const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal), Z = (z) => z0 + z * u;
      const out = [base];
      // body with a front seam and two buttons
      out.push(solid(slabOf(pl(-26, -22, 44, 44, 4), z0, 20 * u, P, 6, 0.8), toneOf(pal), {
        crease: 'lo', inner: line(segment(at(18, -18, 8), at(18, 18, 8), P), 'mid') + dots(pointsAt([at(18, 10, 14), at(18, 15, 14)], P), 1.3, '#6f6559'),
      }));
      // lid over the paper roll, the roll's end cap and the paper slot
      out.push(solid(slabOf(pl(-24, -20, 30, 40, 6), Z(20), 7 * u, P, 6, 0.8), NEUTRAL, { crease: 'lo' }));
      out.push(solid(cylinder(-9 * u, 20.5 * u, 5 * u, Z(14), 2 * u, P, 20), solidTone('#d6cabb')));
      out.push(line(lineOnTop([8 * u, -16 * u], [8 * u, 16 * u], Z(20), P), 'hi', 1.8));
      // live: the receipt coming out of the slot, with printed lines
      const receipt = (s) => {
        const len = 2 + s.out * 26;
        let text = '';
        for (let z = 4; z < len - 2; z += 4) text += segment([8.6 * u, -10 * u, Z(20 + z)], [8.6 * u, (z % 8 ? 6 : 10) * u, Z(20 + z)], P);
        return solid(slabOf(pl(7.2, -13, 1.2, 26, 0.2), Z(20), len * u, P, 2), PAPER, { line: 'hi', crease: 'none', inner: line(text, 'lo', 0.7) });
      };
      // live: status light, green while printing
      const light = (s) => { const [[x, y]] = pointsAt([at(18, -12, 14)], P); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${(1.8 * u + 0.4).toFixed(2)}" fill="${s.out > 0.05 ? '#7fc278' : '#b8ad9f'}" stroke="#211e1b" stroke-width=".6"/>`; };
      return { env: env(hx, hy, Z(48)), layers: [...out, { live: 'receipt', draw: receipt }, { live: 'light', draw: light }] };
    },
    state: () => ({ out: 0, printing: 0 }),
    ping(s) { s.printing = 1.2; },
    tick(s, dt) {
      const prev = s.out;
      s.printing = Math.max(0, s.printing - dt);
      s.out = s.printing > 0 ? Math.min(1, s.out + dt * 1.1) : Math.max(0, s.out - dt * 2.5); // prints, then the receipt is torn off
      return s.out !== prev ? { receipt: true, light: true } : null;
    },
  };

  return { looks: { impressora }, glyphs: { printer: 'impressora', receipt: 'impressora' } };
};
