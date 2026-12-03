# Looks: the box becomes the object that does the job

A `block` (or `db`) can be drawn as a **physical object whose operation is the component's role**, in the style of the [anatomy](https://github.com/wheresryan22/anatomy) skill: many small, precise parts, faces in four tones, correct paint order, a single "lit" part that moves, calm motion tied to what happens in the scene. The object sits on a **plinth in the entity's color** (the color identity stays) and the name goes on a plaque below; `sub` becomes a discreet line under the name.

## Catalog

| `look` | object | what animates | glyphs that select this look |
|---|---|---|---|
| `gateway` | turnstile with a barrier arm, cabinet and traffic light | the barrier rises on each request; failure lights the red | shield, shield-check, key-round, lock |
| `queue` | belt on legs with a hopper and trays | the belt moves; speeds up when a message arrives; `items` = trays (0–6) | inbox, mail, list-ordered |
| `server` | open rack with 4 blades | LEDs blink faster with `cpu`; amber with `cpu` ≥ 85% | server, container |
| `balancer` | rotating distributor with 3 outputs | the pointer turns to the next output on each request | balancer, split, network |
| `worker` | bench press with gears | the press comes down on each job; gears turn ∝ `cpu` | bot, cpu, cog |
| `database` | stack of platters with an arm and a glass gauge | marks rotate, the arm sweeps on write; `cpu` = gauge level | every `db` (default) |
| `cache` | index-card file with 6 drawers | a drawer opens with the card raised on each hit | hard-drive |
| `external` | card terminal on a counter | the card goes in on each call; green light (ok) or red (failure) | credit-card, landmark, message-circle, globe |
| `dlq` | dumpster with an open lid and letters | a letter drops in on each message; `items` = letters at the bottom | archive, trash, trash-2 |
| `scheduler` | two-bell alarm clock | hands turn; the hammer rings when a job fires | alarm-clock, timer, calendar-clock |
| `llm` | processor on a board, with pins and traces | the die cells light up; a wave on each call | brain, sparkles |
| `webhook` | mailbox on a post | a letter goes in the slot and the flag rises on each delivery | webhook, bell, send |

**Inside a service** (code layers) and infrastructure around it:

| `look` | object | what animates | glyphs that select this look |
|---|---|---|---|
| `controller` | service counter with a window and a stamp | the stamp comes down on each request; red light on failure | code, code-xml, braces, route, square-code, door-open |
| `service` | workbench with a gearbox and a vise | gears turn ∝ `cpu`; speed up on each call | workflow, puzzle, component, blocks, wrench, hammer, git-branch |
| `repository` | drawer cabinet with a ledger | a drawer slides out with the cards on each query | folder, folder-open, files, file-text, book-open, library, table |
| `validator` | gauge jig with a rail, a reject tray and two lights | the token passes the jig (green) or is pushed to the rejects (red) | list-checks, check-check, file-check, scale, scan-line |
| `middleware` | in-line filter on a duct, with a pressure gauge | the needle jumps on each request; red on failure | funnel, layers, git-merge |
| `adapter` | socket and plug with a cable | the plug goes in when there is traffic; failure pulls it out with a red light | plug, plug-2, plug-zap, cable, link, arrow-left-right, unplug |
| `storage` | crates stacked on a pallet | a crate goes down the pile on each upload; `items` = crates | package, boxes, cloud, cloud-upload, folder-archive, warehouse, image |
| `search` | rotating card index under a magnifier | the index turns and the magnifier moves to the found card | search, scan-search, text-search, file-search |
| `auth` | key board and badge reader | the badge touches the reader; green accepted, red refused | fingerprint, user-check, id-card, badge-check, key, user-round-check |
| `monitor` | screen with a live chart and a beacon | the chart moves ∝ `cpu`; red beacon on failure | activity, gauge, chart-line, chart-column, monitor, eye, radar |
| `stream` | broadcast hub with outputs and a mast | each event leaves through all outputs; rings pulse on the mast | radio, rss, megaphone, share-2, satellite-dish |
| `config` | switch panel with sliders | a switch flips on each change; lights show on/off | settings, settings-2, sliders-horizontal, sliders-vertical, toggle-left, toggle-right, flag |

`examples/looks-catalog.course.json` shows all 24 with traffic, plus a look written for the course (open it in the browser or see the gallery).

## How to choose

- Without `look`, the box chooses by `glyph` (tables above). Ambiguous glyphs (`zap`, `check`, `clock`…) **stay cubes**: use an explicit `look`.
- **Every piece with a role gets an object**, including inside an `inside`: code layers (controller, service, repository…) use the looks in the second table. `"look": "box"` is only for **states** (waiting / active / completed) and abstract concepts that are not a piece of the system.
- None of the 24 tells the truth about the piece (an invoice issuer, a picking robot, an RFID reader)? **Write a look for the course** (below) instead of falling back to the cube.
- The box is a **third party best told by its brand** (payment provider, cloud vendor, partner API)? Give the block an **`art`**: an SVG logo painted on its front face (below).
- `db` becomes `database` by default; `"look": "box"` goes back to the cylinder.
- Everything else stays the same: `color`, `s`/`d`/`w`, `cpu`, `heat`, `dead`, `dim`, `lift`, `tags`, `pills`, `inside`.

## What changes in the layout

- The name leaves the top of the cube and goes to a **plaque below the plinth**. A `tags`/`cpu` pill **above** a neighbor can touch it: run `snapshot.mjs` and, if `overlap` shows up, use `"pills": "below"` on the neighbor or move it 1–2 units away.
- The objects use the box footprint (`s`, or `d`×`w`); 3.5–6 is the good range. Smaller than 3 loses detail.
- `prefers-reduced-motion`: everything stays still in the rest pose.

## Motion comes from the scene

The engine tells the look when a packet **arrives** at it (`ping`) and when it fails (`fail` on the link). `cpu` is read every frame. So the object only "works" when the step has `flows` passing through it, which reinforces the script: a step without traffic shows the object at rest.

## Creating a look for the course (the agent writes it)

When the domain calls for an object that is not in the catalog, write a `.mjs` file next to the course and declare it:

```json
{ "looks": ["./looks/printer.mjs"], "lessons": [ … { "type": "block", "look": "printer", "label": ["Invoice issuer"] } … ] }
```

The file has **no imports**: the drawing kit arrives as an argument. It returns the looks (and, optionally, glyphs that start selecting them):

```js
export default ({ kit, core }) => {
  const { slabOf, cylinder, segment, lineOnTop, pointsAt } = kit;          // geometry (anatomy kit)
  const { NEUTRAL, toneOf, solidTone, solid, line, dots, beam, env, rig, planeX, planeY, gear } = core; // painters
  const printer = {
    build(e, P, pal) {               // P: camera aligned to the stage; pal: palette of the entity's color
      const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal); // scale (draw for ±40), plinth in the entity's color
      const Z = (z) => z0 + z * u;
      const body = solid(slabOf(pl(-26, -22, 44, 44, 4), z0, 20 * u, P, 6, 0.8), toneOf(pal));
      const paper = (s) => solid(slabOf(pl(7, -13, 1.2, 26, 0.2), Z(20), (2 + s.out * 26) * u, P, 2), solidTone('#fbf7f0'));
      return { env: env(hx, hy, Z(48)), layers: [base, body, { live: 'paper', draw: paper }] };
    },
    state: () => ({ out: 0, t: 0 }),
    ping(s, kind, failed) { s.t = 1.2; },                   // a packet arrived (failed = failed on the link)
    tick(s, dt, e) { s.t = Math.max(0, s.t - dt); const o = s.out; s.out = s.t > 0 ? Math.min(1, o + dt) : 0; return o !== s.out ? { paper: true } : null; },
  };
  return { looks: { printer }, glyphs: { printer: 'printer', receipt: 'printer' } };
};
```

Complete example: `examples/looks/printer.mjs` (used in the catalog). The 24 looks in `assets/runtime/looks.js` and `looks-more.js` are the best reference for parts and motion; recipes in `references/figure-craft.md`.

**`validate` loads and draws every look** (three sizes, pings and frames) and refuses with a JSON path: imports, a repeated name or one outside `a-z0-9-`, a `build` that throws, an invalid `env`, geometry with `NaN`, and SVG with a script, `on…=` or an embedded document. The `build` embeds the file in the HTML (it stays a single, offline file). The file is **executed code** in `validate`/`build` (Node) and on the page: write it yourself or use only looks from trusted sources, as you would with any project script. Then `snapshot` as usual: the look must be legible at real size.

Drawing rules (the same as the catalog): paint from back (−x, −y, low) to front (+x, +y, high); visible faces are +x (front-right) and +y (front-left). Lowercase hex follows the dark theme; **UPPERCASE stays fixed** (rubber, chip, openings, screens). Many small parts, a single lit part, calm motion tied to `ping`/`cpu`. `tick` returns only the parts that changed (or `null`): redrawing everything every frame is heavy on phones.

## Course art: a logo on the block

Some boxes are best told by their brand. Declare SVG files in the course and give a plain block an `art`:

```json
{ "art": { "acme": "./art/acme.svg" }, "lessons": [ … { "type": "block", "art": "acme", "label": "Acme Pay", "color": "blue" } … ] }
```

- The art is painted **in isometric projection on the block's front face** (the +x face), fitted with its aspect ratio kept. The name goes to the plaque below, as with looks; the top stays clean.
- Only on `block`, and only without a `look` (a look draws its own object): `art` already counts as saying what the box is, so it does not trigger the plain-cube warning.
- Paths are relative to the course file. `validate` **rebuilds the file from an allow-list**: shapes, gradients, clips, masks, `use` and text survive; `<script>`, `on…=`, `<foreignObject>`, `<image>`, links, external `href`/`url()` and `data:` are removed (a warning lists what went). Class rules from `<style>` (Illustrator/Inkscape exports) become attributes; ids get an `art-<name>-` namespace; colours are upper-cased, so **brand colours stay fixed in the dark theme**.
- The root needs a `viewBox` (or numeric `width`/`height`). Over 60 KB after cleaning warns, over 240 KB fails: the face is a few dozen pixels wide, simplify (`npx svgo --multipass`).
- Use a flat mark (symbol, monogram) rather than a wordmark: small text on a face is unreadable. Prefer logos the user owns or may use; trademarks belong to their owners.

### Art from an image (PNG/JPG → SVG)

The build takes SVG only. When all you have is a raster logo, screenshot or photo, vectorize it first and keep the result next to the course. `node SKILL_DIR/scripts/vectorize.mjs logo.png -o .iso-explainer/<id>/art/logo.svg` tries each method below in turn and writes the SVG already cleaned by the art sanitizer:

1. an OpenAI-compatible endpoint serving Unlimited-SVG, when `ISX_VECTORIZE_URL` is set (`…/v1/chat/completions`; `ISX_VECTORIZE_MODEL` and `ISX_VECTORIZE_KEY` are optional), at temperature 0.2;
2. `vtracer` on the PATH (`cargo install vtracer --version 0.6.4`: the 1.x crate is a library without the command);
3. `potrace` with ImageMagick `magick`;
4. otherwise it exits 2 and says what to install.

`make` does the same on its own when `"art"` points at a `.png`/`.jpg`/`.webp`: it vectorizes the image and points the course at the `.svg`. When no method works, it lists the art in `needsContent`. The image is sent only to the endpoint you configured.

- **Unlimited-SVG** (Baidu, MIT code, `baidu/Unlimited-SVG` on Hugging Face): a 0.5B-active multimodal model that redraws any image as structured, editable SVG. Needs x86-64 Linux and an NVIDIA GPU with BF16. Run `infer_hf.py image.png` (Transformers) or serve it with vLLM (OpenAI-compatible endpoint, prompt `"<image> SVG:"`). Use a **low temperature (0–0.3) for logos, diagrams and UI**, 0.5–0.8 for photos. Its output can exceed 10k tokens: run it through `svgo` before declaring it.
- Without a GPU: Inkscape (*Path → Trace Bitmap*), `potrace`, or `vtracer` produce a usable mark from a clean logo.
- Always `validate` and `snapshot` the result: tracings can bring stray background rectangles (delete the full-size white `rect`) and a busy tracing reads as noise on a small face.

A tracing can also serve as **reference for writing a look** (above): the agent reads the shapes and rebuilds the object with the kit, separating the parts that move. The traced SVG itself is never a look (it has no parts, `ping` or `tick`).

## Contributing a look to the catalog

A look useful to many courses goes in `assets/runtime/looks-more.js` (same format, with normal kit imports), in `MORE_LOOKS` and, if it makes sense, in `MORE_GLYPHS`. The test `test/looks.test.mjs` covers every look automatically (finite geometry, ≥ 30 paths, motion).
