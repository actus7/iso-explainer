# Engine: how it works, how to extend it, how to publish

## Architecture

```
course.json ──scripts/lib/resolve.mjs──▶ resolved course (complete scenes per step)
                                              │
scripts/build.mjs ── bundles icons.js + engine.js + app.js (IIFEs) + styles.css + fonts ──▶ index.html
```

- `engine.js` — everything stage-related. Pure SVG generated as strings, no dependencies.
  - `iso(x,y,z)` projection; `prism()` rounded box (hexagonal silhouette, top, side, highlight, bevel); `roundPoly`/`roundLine` rounded corners; `clipStart/clipEnd` clip links at the entity outline.
  - `RENDER[type](e) → { body, over, poly, boxes, bounds }`: `body` goes into the depth-sorted layer, `over` (pills/labels) always on top, `poly` clips links, `boxes` are precise obstacles for labels, `bounds` feeds the camera.
  - `Stage`: layers `floor → links → packets → ents → over → hud`.
    - `frame(scenes)` precomputes the camera plan of each step in sequence (stability).
    - `goTo(scene)` does the diff: **exit** (420 ms, sinks and fades) → **move** (820 ms, interpolates every numeric field; tags/labels crossfade) → **enter** (680 ms, drops in with *back* easing, staggered 130 ms in depth order) → links draw themselves (560 ms, `stroke-dashoffset`) → camera interpolates along → on settling: flows start and new/changed entities get a halo.
    - `layoutOf` + `planFor`: scene bounds (entities + link samples + labels), corner choice for the `panel`, cost-based label placement, zoom in steps of 0.05.
    - `tick` (rAF): camera, tweens, depth sorting, links, packets (`getPointAtLength` on the path), effects.
    - Gestures: Ctrl/⌘+wheel, double click/tap, drag with zoom, pinch, swipe (`onSwipe`).
- `app.js` — shell: reads `window.__COURSE__`, builds the page, routes `#/lesson/step` (1-based), progress/theme/voice in `localStorage` (`isx:<meta.id>:*`), HUD, timeline, guide, search, shortcuts.

Reduced motion (`prefers-reduced-motion`): instant transitions and half the traffic.

## Automation hook

`window.__isx = { stage, go(lessonId, stepIndex), replay(), course, state }` — `state.animating` says whether the transition has finished. Useful for recording video/GIF (Playwright `recordVideo` + `go` in sequence), tests and embedding in a site (`<iframe src="index.html#/lesson/3">`).

## Extending

**New entity**: write `renderX(e)` in `engine.js` returning `{ body, over, poly, boxes, bounds }` (use `iso`, `prism`, `paintPrism`, `pill`, `boxOf`), register it in `RENDER`, `DEFAULTS` (every animatable field needs a numeric default), `footprint`/`centerOf` if the shape is not square, `ENTER_FROM`/`EXIT_TO` if you want a different entrance, and add the type to `ENTITY_TYPES` in `resolve.mjs`.

**New packet type**: shape in `Stage.launch`, colors in `styles.css` (`.pkt--x`, `.pkt--x.pkt--back`, `.lg--x`), optional speed in `KIND_SPEED`, label in `STRINGS` (app.js) and in `PACKET_KINDS` (resolve.mjs).

**New metric format**: `fmtMetric` in `app.js`.

**New language**: copy the `en` block of `STRINGS`, translate it (including `metricLabels`) and use `meta.locale`.

**New link style**: `.link--x` in the CSS, marker in `updateLinks`, name in `LINK_STYLES`.

Keep new SVG colors in lowercase hex so they inherit the dark theme.

## Generating courses with code

An `.mjs` can export the course assembled by functions (useful for N servers, rings, grids):
```js
const server = (i) => ({ type: 'block', x: 6, y: -2 + i * 8, s: 3.6, label: [`API ${i + 1}`] });
export default { meta: {...}, modules: [...], lessons: [{ ..., steps: [{ ..., scene: { entities: Object.fromEntries([0,1,2].map(i => [`api${i}`, server(i)])) } }] }] };
```
`node scripts/build.mjs course.mjs`.

## Deploy

The build produces a single HTML file with no external requests (with `--fonts inline`, the default).
- **Vercel**: folder with `index.html` → `npx vercel deploy --prod` (or drag the folder into the dashboard). For long caching, nothing to configure.
- **Netlify**: drag to app.netlify.com/drop a folder containing only `index.html` (not the whole `.iso-explainer/<id>/`, which carries `course.json` and `shots/`).
- **GitHub Pages**: commit `index.html` to `docs/` or to the `gh-pages` branch.
- **Artifact / attachment**: the file is already self-contained; open it straight from disk.
- `--fonts google` produces an HTML ~110 KB smaller that downloads the font from Google Fonts; `--fonts none` uses the system monospace.

Share image: generate the capture with `snapshot.mjs --step N --viewport desktop` (1440×900), crop to 1200×630 in any editor and point `meta.ogImage` at the public URL.

## Third-party licenses

Icons: Lucide (ISC) — `assets/runtime/LUCIDE-LICENSE.txt`. Font: JetBrains Mono (SIL OFL 1.1) — `assets/fonts/OFL.txt`. The engine and shell are original code of this skill.
