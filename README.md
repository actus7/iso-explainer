# iso-explainer

[![ci](https://github.com/actus7/iso-explainer/actions/workflows/ci.yml/badge.svg)](https://github.com/actus7/iso-explainer/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/iso-explainer.svg)](https://www.npmjs.com/package/iso-explainer)
[![License: MIT](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)

> 🇧🇷 [Leia em português](README.pt-BR.md)

An **agent skill** that turns a system, an architecture or a project's history into an **animated, step-by-step isometric explainer**. Every box is a small machine that does its job: the gateway's boom lifts for each request, the queue's conveyor carries the messages, the worker's press comes down for each job. Links draw themselves, packets flow, servers overheat and fail, HUD metrics count to their new values, and a side panel explains *why* each change happens.

Your agent writes **one typed JSON file**. A deterministic compiler turns it into **one self-contained `index.html`** (~420–530 KB, with fonts, icons and engine inlined) that works offline and deploys anywhere.

**[▶ Live demos](https://actus7.github.io/iso-explainer/)** · [demos em português](https://actus7.github.io/iso-explainer/pt-BR/)

![Architecture tour](docs/img/architecture.png)

## Install

**Claude Code**

```bash
npx iso-explainer install            # ~/.claude/skills/iso-explainer (every project)
npx iso-explainer install --project  # ./.claude/skills/iso-explainer (commit it with the repo)
```

**Codex, Cursor, OpenCode, Gemini CLI and other agents** (via the open [skills CLI](https://github.com/vercel-labs/skills)):

```bash
npx skills add actus7/iso-explainer -g
```

**claude.ai**: download `iso-explainer.zip` from the [latest release](https://github.com/actus7/iso-explainer/releases/latest) and upload it under *Customize → Skills → + → Upload skill*.

**Any folder**: `npx iso-explainer install --dir <skills-folder>`. Add `--force` to update an existing install.

Requires Node.js ≥ 18.17. The visual audit uses Playwright when it finds it (local, `PLAYWRIGHT_PATH` or a global install) with its Chromium or an installed Chrome/Edge; without Playwright it drives an installed Chrome/Edge over DevTools (Node ≥ 22), and with no browser at all it still runs a static layout audit.

## Three modes

| Mode | For | Demo |
|---|---|---|
| **Course** (default) | teaching a concept: problem → technique → solution → trade-off | [Engineering in Practice](https://actus7.github.io/iso-explainer/course.html) |
| **Docs** (`mode: "docs"`) | showing how an existing system works, flow by flow, focusing on one part per step | [Orders Platform: architecture](https://actus7.github.io/iso-explainer/architecture.html) |
| **Story** (`mode: "story"`) | why the system is the way it is: each decision with context, rejected alternatives, consequences and sources (ADRs, RFCs, PRs, agent sessions) | [Orders Platform: the story](https://actus7.github.io/iso-explainer/story.html) |

## Boxes that show what they do

Blocks are drawn as **objects whose working is the component's job**, in the style of the [anatomy](https://github.com/wheresryan22/anatomy) skill (whose MIT kit is bundled): many small precise parts, four-tone shading, one lit moving part, calm motion driven by the scene. 24 looks ship. Infrastructure: `gateway`, `queue`, `server`, `balancer`, `worker`, `database`, `cache`, `external`, `dlq`, `scheduler`, `llm`, `webhook`, `storage`, `search`, `auth`, `monitor`, `stream`, `config`. Inside a service: `controller`, `service`, `repository`, `validator`, `middleware`, `adapter`, so a drill-down into an API shows a stamping counter and a gear bench, not plain cubes. A block picks one from its icon, or by `"look"`; `"look": "box"` keeps the classic cube.

When none fits, **the agent writes its own look** for the course: a small `.mjs` file with no imports that receives the drawing kit (`"looks": ["./looks/printer.mjs"]`). `validate` loads and test-draws it before the build, and the build inlines it, so the page stays one offline file. **[▶ Catalogue](https://actus7.github.io/iso-explainer/catalog.html)**

A third party best told by its brand can **wear its logo**: declare an SVG (`"art": { "acme": "./art/acme.svg" }`) and give the block `"art": "acme"`. The logo is painted in isometric projection on the block's front face and keeps its colours in the dark theme. `validate` rebuilds the file from an allow-list first, so scripts, handlers, embedded images and outside links never reach the page. Only have a PNG or JPG? Vectorize it first, with [Unlimited-SVG](https://github.com/baidu/Unlimited-SVG) on a GPU, or Inkscape/potrace without one (`references/looks.md`).

![The looks catalogue](docs/img/catalog.png)

In every mode, a box can have an **`inside`**: a magnifier appears on it and clicking dives the camera into an internal view. That view is either a mini diagram with its own steps or an interactive **mechanism figure** built as a real object (the token bucket is a coin tube with a dispenser and a turnstile), made with `assets/figure/figure.mjs`. Figures follow the host theme without reloading, `Esc` closes them from inside, and `#/lesson/step/box` links straight to an open view.

<p>
<img src="docs/img/course.png" width="49%" alt="Course mode"> <img src="docs/img/story.png" width="49%" alt="Story mode with a decision record">
</p>
<p><img src="docs/img/inside-view.png" width="98%" alt="Inside view of a component"></p>

## Asking your agent

```text
Use the iso-explainer skill to give a tour of this repository's architecture (docs mode):
the main view is the path of an order; give the billing worker an "inside".
```

```text
Use iso-explainer in story mode: run the harvest on this repository and tell the story
of the 2025 architecture decisions, citing ADRs, PRs and sessions.
```

```text
Use iso-explainer to build a lesson on why we need queues, in 8 steps.
```

## Language

The skill is written in English, and the explainer comes out in **the language you talk to your agent in**: titles, step text, labels, metric names and the glossary, with `meta.locale` set to match. Ask for another language, or for the language of the project's docs, and it follows that. The page UI (buttons, timeline, decision records) is built in for English, Portuguese and Spanish; for any other language the agent translates those words through `meta.strings`.

Documentação e exemplos em português: [`i18n/pt-BR/`](i18n/pt-BR/README.md).

## Where the files go

Each explainer gets its own folder at the project root, so nothing collides:

```
.iso-explainer/
  checkout/
    course.json    the source your agent writes
    index.html     the page (build writes it here by default)
    shots/         screenshots and report.json from the layout audit
```

`.iso-explainer/` stays out of git unless you want it versioned. The first time it is neither ignored nor tracked, the agent asks you: if you say no, it adds `.iso-explainer/` to `.gitignore`; if you say yes, you commit it and only `shots/` is ignored.

## CLI

The skill's scripts also run standalone, with nothing installed:

```bash
npx iso-explainer make .iso-explainer/<id>/course.json    # validate → fix presentation → build → audit, until clean → make-report.json
npx iso-explainer validate course.json                  # errors with JSON paths + geometry and text checks (--json: coded findings)
npx iso-explainer build .iso-explainer/<id>/course.json   # → .iso-explainer/<id>/index.html (-o to override; --fonts inline|google|none)
npx iso-explainer snapshot .iso-explainer/<id>/index.html --viewport all --theme both   # screenshots + layout audit → .iso-explainer/<id>/shots/
npx iso-explainer harvest ./my-repo --out .iso-explainer/<id>/dossier   # ADRs, RFCs, git (agent sessions with --sessions auto) → redacted dossier
npx iso-explainer harvest ./my-repo --mode docs --out .iso-explainer/<id>/structure   # manifests, compose, k8s → candidate components + course skeleton
npx iso-explainer vectorize logo.png -o .iso-explainer/<id>/art/logo.svg   # PNG/JPG → clean SVG (Unlimited-SVG endpoint → vtracer → potrace)
```

Start from [`starter.course.json`](skills/iso-explainer/assets/templates/starter.course.json). The full schema is in [`references/schema.md`](skills/iso-explainer/references/schema.md).

## What's in the skill

```
skills/iso-explainer/
  SKILL.md                  workflow and quality rules for the agent
  references/               schema, entities, layout, flows, storytelling, docs, story, inside, design system, engine
  scripts/make.mjs          one command to a clean page: fixes layout/labels on its own, hands content back in make-report.json
  scripts/validate.mjs      validates the course (JSON-path errors, geometry, text length)
  scripts/build.mjs         course → single index.html
  scripts/snapshot.mjs      per-step screenshots (+ every inside view) and layout audit (Playwright → Chrome/Edge over DevTools → static)
  scripts/harvest.mjs       story: dossier from ADRs, RFCs, git and (opt-in) agent sessions, secrets masked; --mode docs: the repo's structure
  scripts/vectorize.mjs     PNG/JPG → clean SVG for course art
  assets/runtime/           isometric engine, shell, the 24 looks, the anatomy kit (MIT), styles, icons
  assets/figure/            page builder for mechanism figures
  examples/                 a course, an architecture tour, a project story, the looks catalogue and a figure (English)
```

The scripts are plain Node with zero dependencies.

## Development

```bash
npm test              # validates and builds every example, checks docs/ is current, tests the installer
npm run test:browser  # drives every example in Chromium: navigation, themes, pause, traffic, every inside view
node scripts/browser-profile.mjs   # frame times of the step 1 → 2 transition at 1× and 4× CPU
```

After changing the runtime or an example, rebuild the gallery: English pages from `skills/iso-explainer/examples/` into `docs/`, Portuguese pages from `i18n/pt-BR/examples/` into `docs/pt-BR/` (`npm test` names each command). Then refresh the README and gallery images with `node scripts/readme-images.mjs`.

`i18n/pt-BR/` holds the Portuguese translation of `SKILL.md`, the references and the examples. It is not shipped in the package. When a rule changes in the English skill, update the translation in the same PR.

Before opening a PR that touches the runtime, run `npm run test:browser` and `snapshot --viewport all --theme both --insides` on the examples you touched.

Releasing: bump `version` in `package.json`, update `CHANGELOG.md`, then `git tag vX.Y.Z && git push --tags` (attaches the claude.ai ZIP) and `npm publish`.

## License

MIT. [Lucide](https://lucide.dev) icons (ISC), [JetBrains Mono](https://www.jetbrains.com/lp/mono/) (OFL) and the [anatomy](https://github.com/wheresryan22/anatomy) kit (MIT, © 2026 Ryan) keep their own licenses.
Inspired by the visual language of interactive system design courses and by [Archify](https://github.com/tt-a1i/archify)'s JSON → HTML flow. No code from those projects was copied.
