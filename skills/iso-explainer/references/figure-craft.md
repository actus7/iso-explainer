# Figure craft (looks and inner views)

Condensed from the rules and recipes of the [anatomy](https://github.com/wheresryan22/anatomy) skill (MIT, © 2026 Ryan), whose kit (`assets/runtime/kit.js`) is embedded here. It applies to writing a new look or an `inside` figure.

## The idea that matters

**The object is the explanation.** Do not draw boxes, arrows and labels: invent a real, well-made machine whose operation *is* the concept, and say in one sentence what moves and what that movement means. Two ways to get it wrong: **too abstract** (floating slabs, boxes with names) and **too flat** (one big block with two lines). The cure is the same: a recognizable machine made of many small pieces with a purpose.

| Concept | Object |
|---|---|
| rate limit (token bucket) | tube of tokens with a dispenser and a turnstile |
| queue | conveyor with trays |
| cache that skips work | card index: the right drawer opens |
| circuit breaker | breaker switch with a lever that trips and resets |
| consistent hashing | carousel with slots around a ring |
| LSM tree | shelves that step down and compact into bigger boxes |
| exponential backoff | clock with marks that spread apart |

## Workflow

1. **Truth first.** Real numbers and behavior (rates, capacities, thresholds). The live readout, the movement and the legend all come from the same pure model.
2. **Invent the object** (one sentence: what moves and what it means).
3. **Part list before geometry:** base (plate, feet, groove, corner screws, ruler, nameplate), structure (columns, rails, stops), mechanism (carriage, bushings, springs, pointer), controls (knurled knob, lever) and the subject, the only lit piece. 40–80 in a figure; 15–35 in a look.
4. **World:** units ≈ 1 px of the real object, x and y on the floor, z up. Planes as rounded rectangles `{x, y, w, d, r}`. Figure: `fitProjection(points, 640, 360, { pad })`. Look: `rig()` already gives the stage camera.
5. **Geometry once:** everything static is computed at build time; moving parts are redrawn only when they change.
6. **Paint back to front, bottom to top.** Split whatever wraps another piece (a spring around a rod = back half, rod, front half). A moving piece is drawn where it physically is.
7. **Frame** (figures): Fig n, short title, interaction hint, live readout; words outside the drawing.
8. **Calm motion:** exponential follow or a real spring, never a jump; pause offscreen; still pose with reduced motion.
9. **Check like a critic:** capture, zoom 3–4× and look for empty faces, loose lines, wrong paint order; in both themes.

## Finishing rules

- **Solids, not wireframes.** Every piece has a fill; what is in front hides what is behind. No dashed "hidden" lines.
- **Let the kit shade:** `slabOf`/`cylinder`/`extrude` give four side tones and a lighter top; `beam` makes tilted or rotated pieces.
- **Tone hierarchy:** base and feet quiet, structure neutral, subject with color; **one** lit piece (the one the reader should look at). Color only where color is the subject.
- **Small, precise detail, never noise:** chamfers 0.4–1.6; groove 4–6 from the edge; screws as dot + ring at the corners; ruler with a mark every 4–5 and a larger one every 5th; nameplate with three lines of "text". Every detail belongs to a piece.
- **Every line ends in something** (a face, another line, a point). No leader lines, balloons or dimension arrows.
- **Volume:** real thickness, things resting on things, soft shadow under the base and under what is raised.
- **Composition:** the object takes 55–65% of the card and still reads at 390 px wide.
- **Theme:** lowercase hex follows the dark theme; UPPERCASE stays fixed for materials that are dark by nature (rubber, chips, openings, screens).

## Recipes (kit + painters)

```js
import { kit as K, paint as C } from '../../assets/figure/figure.mjs'; // aliases used below (as in examples/figures/token-bucket.build.mjs)
// base with feet, groove and screws
for (const [x, y] of K.corners(BASE, 14)) art.push(C.solid(K.cylinder(x, y, 6, -5, 5, P, 18), DARK));
art.push(C.solid(K.slabOf(BASE, 0, 10, P, 8, 1.6), C.NEUTRAL) + C.line(K.planOutline(K.insetPlan(BASE, 6), 10, P), 'lo'));
for (const [x, y] of K.corners(BASE, 9)) art.push(C.screw(P, x, y, 10));
// ruler: thin strip + marks hanging from the edge
const t = K.topTicks(-100, 40, 4, 5, edgeY, z, [2.5, 4.5], P); C.line(t.minor, 'lo') + C.line(t.major, 'mid');
// glass (tube, gauge): contents first, then the glass
art.push(contents, C.glass(K.cylinder(x, y, r, z, h, P, 36)));
// knurled knob
C.solid(K.cylinder(x, y, r, z, h, P, 24), C.NEUTRAL, { inner: C.line(K.knurl(x, y, r, z, z + h, 28, P), 'lo') });
// swinging arm/lever: beam from a to b, `side` = width axis
C.beam(pivot, tip, [0, 0, 1], width, thickness, P, C.solidTone('#e5534b'));
// drawing on a vertical plane (dial, door, gear): planeX/planeY with [a, z] pairs
C.fillPath(C.planeY(yFace, C.gear(cx, cz, r, 10, rot), P), '#ebe3d7');
```

Complete example: `examples/figures/token-bucket.build.mjs` (figure) and the 12 looks in `assets/runtime/looks.js`.
