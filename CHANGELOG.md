# Changelog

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
