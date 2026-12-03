# Changelog

## 1.9.1 — 2026-12-03

Fixes found by running 1.9.0 end to end on a demo repository (docs and story explainers, PNG art, insides, every audit rung).

- **Automatic layout keeps the main path in one row.**
  - The client in front of the edge opens the first column: before, a feeder with a single link became a "leaf" and hung below what it feeds.
  - When every way out of a component ends in a leaf, the first one in `links` order takes the next column: worker → partner stays in the flow, and the DLQ hangs below.
  - In a column, what carries the flow on sits on the main row and dead ends hang below. Before, a queue could land at the bottom of a column of five, with long diagonals across the stage.
  - Columns open up for the longest label on a link between them, and a leaf whose link has a label gets half a row more.
- **`make` no longer leaves failed attempts in the course.**
  - When a ladder runs out, the presentation fields it touched are put back and the gaps it opened are closed again; its fixes are marked `reverted`.
  - Fixes applied in the last round, which were never checked, are put back.
  - The summary counts only the fixes that stayed.
- **`make` stops trying label positions that cannot work.** A label longer than the line between its ends (`label-gap`) skips the `labelAt` rungs, in validate and in the audit.
  - A new rung opens room instead. Between pinned ends, the far end and everything beyond it move 4 units along the link, zones stretch, and the author's layout is kept rather than dropped.
  - A label cut at the edge of a phone screen goes to the author with a hint (the camera stops at zoom 0.3). Moving the label cannot fix it.
- **`make` fixes link labels inside single-scene insides.** Inside views with `scene` and no `steps` were not reached.
- **Two-line names on plain blocks:** the icon moves up and shrinks so the first line stays clear of it.
- **`harvest --mode docs`** links Kubernetes workloads to what their container env names (`DATABASE_URL`, `REDIS_URL`…).
- **`harvest` story:** dossier paths use `/` on Windows too.
- **`vectorize`:** the install hint is `cargo install vtracer --version 0.6.4`. The 1.x crate is a library without the command.
- **Tests:** fake keys in the harvest test are assembled at runtime, so GitHub secret scanning no longer flags them. New tests for autofix, layout and make (112 in total).

## 1.9.0 — 2026-12-02

The skill reads a repository's structure for docs mode, turns PNG/JPG logos into course art, and the story harvester gets safer defaults.

- **`harvest --mode docs`** (`scripts/lib/structure.mjs`) reads package manifests and workspaces (JS and Python), `docker-compose` (images, build contexts, `depends_on`, environment), Dockerfiles, Kubernetes manifests and `.env` examples.
  - It proposes candidate components with a look: `database`, `cache`, `queue`, `search`, `storage`, `llm`, `external`, `gateway`, `worker`, `scheduler`, `balancer`, web front ends as the device the user holds. It also proposes the links between them, and every component and link lists the files behind it.
  - A compose service and a client library for the same database meet in one box. An app that runs as several compose services (web + worker from one build) is drawn as those services.
  - Writes `structure.md`, `structure.json` and `structure.course.json`, a docs skeleton (overview + one focus step per component) that validates, builds and audits clean. Texts and `inside` views are left to the agent.
  - Exit 3 when nothing is recognised.
- **`npx iso-explainer vectorize logo.png`** (`scripts/vectorize.mjs`) tries, in order: an OpenAI-compatible endpoint serving Unlimited-SVG (`ISX_VECTORIZE_URL`, temperature 0.2), then `vtracer`, then `potrace` with ImageMagick. Otherwise it exits 2 with what to install. The SVG always goes through the art sanitizer before it is written. **`make`** vectorizes `"art"` entries that point at PNG/JPG/WebP and switches the course to the `.svg`; when no method works, it lists the art for the author.
- **Story harvest:**
  - Agent sessions are now opt-in (`--sessions auto` or folders; the default is `none`).
  - Placeholders are English (`[secret]`, `[password]`, `[private key removed]`).
  - Stripe `sk_live_`/`rk_live_`/`whsec_` keys and any `NAME=value` whose name holds secret/token/password/api key (`AWS_SECRET_ACCESS_KEY=`) are masked.
  - An empty dossier exits 3 with what to check.
- `make` re-reads the course when it stops at the round limit, so the report matches the file.
- CI: the browser job also runs on Windows, the DevTools audit rung is checked with the runner's Chrome, and a transition profile is published to the job summary as a warning, never a gate.
- Measured and dropped: building only the icons a course uses would save 5–7% of the page, under the 10% bar set for it.
- pt-BR: `i18n/pt-BR/skill/SKILL.md` follows the new workflow (`make`, `harvest --mode docs`, `vectorize`).

## 1.8.0 — 2026-12-02

One command from course to a clean, audited page, an audit that never dead-ends, and lighter transitions.

- **`npx iso-explainer make <course.json>`** loops through validate, presentation fixes, build and audit (a fast pass, then every viewport, both themes and the insides) until the page is clean. It writes `make-report.json` with `status` (`ok`, `needs-content` or `blocked`), every fix, what only the author can resolve (with the JSON path and a hint), and advice.
  - Fixes are ladders per finding: drop `x`/`y` so the layout places overlapping entities, put pills below, slide link labels with `labelAt`, wrap a long name written on a block face, list a lesson missing from its module.
  - Text, entities, links and steps are never changed. A round that introduces errors is undone, and the original is kept as `course.before-make.json`.
  - `--git ignore|version|ask` records the `.gitignore` decision instead of stopping to ask; `--strict` turns advice into blockers; `--no-fix` only diagnoses.
- **Structured findings:**
  - `validate --json` adds `findings` with stable codes (`overlap`, `label-gap`, `plain-cube`, `no-inside`, `label-long`, …).
  - Every issue in the snapshot's `report.json` carries `code`, `ids`, `links`, `lesson`, `step`, `viewport` and `theme`, and says which `method` ran.
- **The audit always runs:** local Playwright → `PLAYWRIGHT_PATH` → a global Playwright (also nested inside other global packages) → an installed Chrome/Edge driven over DevTools (Node ≥ 22, no Playwright needed) → a static layout audit in Node, with no screenshots. `report.json` is always written. `ISX_BROWSER=cdp|static` forces a rung.
- **Transitions:**
  - The camera moves the drawing by `transform` during a transition and commits to the `viewBox` once at the end.
  - Identical redraws are skipped, and live look parts no longer force a full redraw.
  - Link and packet geometry is computed in JS (no forced layout).
  - The stage idles off screen and under an open inside view.
  - Measured against 1.7.0 (4 CPU slowdown, phone viewport, DPR 2, interleaved runs): transition p95 −11% to −33%, main-thread work per transition −7% to −12%, and −15% to −32% at normal CPU speed.
- `label-long` no longer fires for blocks whose name sits on the plate below (a look or art): only names written on the block face are measured.
- `npm run gallery` rebuilds `docs/`. `scripts/browser-profile.mjs` splits a transition into script, style, layout and paint, and profiles built pages for A/B runs.
- SKILL.md workflow now runs `make` and reads its report. README: Node ≥ 18.17 and the browser ladder.

## 1.7.0 — 2026-12-02

Blocks can wear a brand: course art, SVG logos painted on the block's face.

- **`"art": { "name": "./art/file.svg" }`** declares SVG artwork in the course; a block uses it with `"art": "name"`. The art is painted in isometric projection on the block's front face (aspect kept, inset from the rounded edges), the name moves to the plaque below as with looks, and `art` counts as saying what the box is (no plain-cube warning). Only on `block`, and only without a `look`.
- **Untrusted SVG is rebuilt from an allow-list** (`scripts/lib/art.mjs`): shapes, gradients, clips, masks, `use` and text survive; `<script>`, `on…=`, `<foreignObject>`, `<image>`, links, external `href`/`url()` and `data:` are removed, with a warning listing what went. `<style>` class rules (Illustrator/Inkscape exports) become attributes, ids get an `art-<name>-` namespace, and colours are upper-cased so brand colours stay fixed in the dark theme. Errors with a JSON path for a bad name, a missing or non-SVG file, an unclosed file, a missing `viewBox`, nothing drawable, or more than 240 KB after cleaning; a warning above 60 KB.
- **Art from an image**: `references/looks.md` explains how to vectorize a PNG/JPG first, with [Unlimited-SVG](https://github.com/baidu/Unlimited-SVG) (GPU, low temperature for logos) or Inkscape/potrace/vtracer, and how a tracing can serve as reference for writing a look.
- The looks catalogue gains a step, *Your art*, with a fictional payment provider (`examples/art/acme.svg`, written the way Illustrator exports).
- Looks and art blocks share one name-plate renderer in the engine.
- Tests: `test/art.test.mjs` (sanitizer, loader, validation, rendering); the browser smoke checks that a step with art actually paints it.

## 1.6.0 — 2026-11-30

The skill speaks English, and every explainer comes out in the user's language.

- **`SKILL.md` and all 12 references are in English.** A new language rule tells the agent to write the explainer (titles, step text, labels, metric names, glossary) in the language the user talks to it in, or the one the user asks for, and to set `meta.locale` to match; the page UI is built in for `en`, `pt-BR` and `es`, and other languages translate it through `meta.strings`.
- **English examples with English names**: `engineering-in-practice.course.json`, `orders-architecture.docs.json`, `orders-story.story.json`, `looks-catalog.course.json`, and the course look `looks/printer.mjs` (was `impressora`). The starter template and the token-bucket figure are in English too. All pass `validate` with no warnings and the full audit with no issues.
- `harvest` writes its dossier in English (it still reads ADR headings in Portuguese and English).
- **Portuguese stays one click away**: `i18n/pt-BR/` holds the translated `SKILL.md`, the references and the original Portuguese examples (not shipped in the package; linked from both READMEs and from `SKILL.md`).
- **Gallery**: English demos at the site root (`course.html`, `architecture.html`, `story.html`, `catalog.html`), Portuguese ones under `pt-BR/`, with language links both ways. The old Portuguese URLs (`curso.html`…) redirect to `pt-BR/`. `scripts/readme-images.mjs` renders every README image (both READMEs), the gallery `.webp` plates and the link-preview `og.jpg` from the English pages; the Portuguese screenshots are gone, only the pt-BR gallery plates stay in Portuguese.
- Tests check all eight gallery pages, and the browser smoke drives the Portuguese examples too.

## 1.5.0 — 2026-11-30

Every explainer gets its own folder, and the agent asks before it lands in git.

- **One folder per explainer: `.iso-explainer/<id>/`** at the project root holds `course.json`, `index.html` and `shots/`. `build` writes there by default: beside the course when it already sits in `.iso-explainer/<id>/`, otherwise in `./.iso-explainer/<meta.id>/` (`-o` still wins). `snapshot` writes `shots/` beside the page unless `--out` is given. Two courses no longer overwrite each other's `dist/index.html`.
- `build` prints a note while `.iso-explainer/` is neither ignored nor tracked by git, and `SKILL.md` tells the agent to ask the user once whether to version it: no adds `.iso-explainer/` to `.gitignore`, yes keeps it and ignores only `shots/`.

## 1.4.0 — 2026-11-30

The delivery audit is about 5× faster, and `validate` asks for the objects the skill already required.

- **`snapshot.mjs` is ~5× faster** (the docs example, all viewports, both themes and every inside view: 283 s → 49 s). Each capture jumps the scene transition to its last frame with the new `__isx.finish()` (the engine's reduced-motion path, so the same final frame) instead of waiting ~1 s in real time, on the main stage and in inside views. Viewport × theme combinations run side by side. Finite CSS animations of the page chrome are finished before the shot, and the audit waits for HUD chips to stop resizing, which removes a latent race on `hud` findings. Control visibility is checked in one round trip; the trial click that detects `blocked` stays.
- `snapshot.mjs --insides` says how many inside views it shot, and notes when there were none.
- **`validate` warns about blocks drawn as a plain cube** (no `look`, and a glyph that implies none), grouped per lesson or inside view. `"look": "box"` opts out for states and abstract concepts. The examples and the starter template now pass with no warnings: queue states and `200 OK` are explicit `box`, the app screen is a `device`, the freight API is `external`.
- `npm run test:browser` also checks the audit: a course with piled-up pills must still fail with `overlap`, and a clean example with inside views must pass.

## 1.3.0 — 2026-11-27

Every box shows what it does, inside services too.

- **12 new looks (24 in all)**. Inside a service: `controller` (a counter that stamps each request), `service` (a gear bench that turns with `cpu`), `repository` (a filing cabinet that pulls the right drawer), `validator` (a gauge gate that pushes rejects aside), `middleware` (an inline filter with a pressure needle), `adapter` (a plug and socket). Around it: `storage` (crates on a pallet), `search` (a rotary card index under a lens), `auth` (key board and badge reader), `monitor` (live chart and beacon), `stream` (a broadcast hub), `config` (a panel of toggle switches). Icons such as `code`, `workflow`, `folder`, `funnel`, `plug`, `search`, `fingerprint`, `activity`, `radio` and `settings` pick them, so an API's inside view no longer falls back to plain cubes.
- **Looks written for the course**: `"looks": ["./looks/x.mjs"]` adds the agent's own looks. A look file has no imports and receives the drawing kit (`({ kit, core }) => ({ looks, glyphs })`). `validate` loads and test-draws every look (three sizes, pings, frames) and rejects imports, clashing names, throwing builds, NaN geometry and scripts or event handlers in the SVG, each with a JSON path; `build` inlines the file, so the page stays one offline file. Example: `examples/looks/impressora.mjs`.
- `SKILL.md` and `references/looks.md`: every part with a role gets an object, including the ones inside an `inside`; `"look": "box"` is only for states and abstract concepts; write a course look instead of falling back to a cube.
- 31 more Lucide icons in the bundled subset (~230). Glyph mappings now only name icons that exist.
- The catalogue example gains a second lesson, "Dentro de um serviço", with the new looks and a course look.

## 1.2.0 — 2026-11-27

Smaller pages, sturdier tooling.

- **~19% smaller HTML** (starter 469 → 378 KB, ~33% smaller gzipped): the five static JetBrains Mono files are replaced by the official variable font (weights 100–800, Latin, OFL). Same glyphs and widths, so line breaks and labels don't move.
- **Validation never crashes**: `validate` and `build` share one checker. Wrong shapes (`body` as a number, scene maps as arrays, bad `flows`/`routes`, empty inside `steps`, non-object steps) and malformed JSON come back as errors with a JSON path; `validate --json` always prints JSON. `build` now also prints the geometry warnings. A bare module lesson id with no lesson warns (likely typo); `{ "id", "title" }` stays a silent "coming soon".
- **`snapshot` waits on the page, not on timers**: each shot waits for its route, the end of the animation, the fonts and, for inside views, the loaded figure or first drawn scene (`window.__isx.state.inside.ready`). Captures that never reach their target, filters that match no step and crashes are listed in `report.json` (`failures`) and exit 1; the browser always closes. New `--fast` for quick checks while authoring (~18% faster on the 6-shot sample; deliver with the default). Docs now say it plainly: `snapshot` needs the Playwright package plus a Chromium (Playwright's, Chrome or Edge).
- **Smoother transitions on slow devices**: links skip the DOM write and the layout-forcing length query when their geometry didn't change (catalogue at 4× CPU: frame p95 83 → 67 ms).
- Repository: `npm run test:browser` drives every example in Chromium (navigation, themes, pause, traffic, every inside view) and runs in CI on Linux; `scripts/browser-profile.mjs` measures transition frame times.

## 1.1.0 — 2026-11-26

Boxes that show what they do.

- **12 looks** for `block`/`db`, built with the vendored [anatomy](https://github.com/wheresryan22/anatomy) kit (MIT): gateway (boom barrier), queue (conveyor), server (blade rack), balancer (turntable distributor), worker (bench press), database (platter stack with gauge), cache (card cabinet), external (payment terminal), dlq (wheeled bin), scheduler (alarm clock), llm (processor), webhook (mailbox). Each animates from the scene: packets arriving, failures, `cpu`. Picked from `glyph` or `look`; `"look": "box"` keeps the cube. Static under reduced motion.
- **Mechanism figures**: `assets/figure/figure.mjs` builds compact, theme-following figure pages with the same kit and painters; the token bucket example is now a coin-tube dispenser with a turnstile and live controls.
- **Inside views**: figures follow theme changes without reloading (postMessage bridge), `Esc` works from inside a figure, `svg` figures are sandboxed too, `height` is honoured, `#/lesson/step/box` opens a view directly and focus returns to the box on close.
- **Automatic layout**: entities without `x`/`y` are placed from the links (columns in flow order, leaves beside their component, serpentine bands for long flows, spacing sized for labels). It is now the recommended way to write a scene, for people and models alike.
- **Focus framing**: a step that dims the rest zooms the camera onto what stays in focus.
- **Strict audit**: `snapshot --insides` opens and shoots every inside view and audits the main and inside stages for overlapping labels, labels over another object, labels clipped or under the HUD, and controls that don't receive a real click (a trial click, since `elementFromPoint` can disagree with the pointer event). Any finding exits 1; `--lenient` fails on errors only.
- `validate` checks lessons and inside steps for overlapping objects and labelled links too short to hold their label, and rejects unknown looks; the build escapes `<!--` as well as `</script` in inline code and course data.
- Link labels avoid objects more strongly.
- New example: `catalogo-looks.course.json`; gallery page for it.
- Repository: the starter template uses the automatic layout (it had a geometry warning); tests run the real `validate` CLI and fail when the GitHub Pages gallery is stale; `.gitattributes` pins LF so builds are byte-identical on Windows and Linux; CI adds Node 24; the release checks tests and that the tag matches `package.json`; the gallery page gets social preview, favicon and WebP thumbnails (~50 KB instead of ~1 MB each).
- `SKILL.md` description carries English triggers too, so the skill activates from English requests.
- Fixes: the close button and step arrows of scene inside views didn't respond (the inside stage's grid was painted over them); lesson header chips wrap under long titles; the sidebar lesson count matches the progress count.

## 1.0.0 — 2026-11-26

First public release.

- Three modes: course, docs (architecture tour) and story (project history), all with `inside` deep dives.
- `validate`, `build`, `snapshot` and `harvest` scripts, also exposed as `npx iso-explainer <command>`.
- `npx iso-explainer install` for Claude Code (`--project`, `--dir`, `--force`); the open `skills` CLI for other agents; a claude.ai ZIP attached to each GitHub release.
- `snapshot` falls back to an installed Chrome/Edge when Playwright's Chromium is missing.
- Long lesson titles and subtitles wrap to two lines instead of being cut off; the phone legend scrolls instead of clipping.
