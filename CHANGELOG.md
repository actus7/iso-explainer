# Changelog

## 1.0.0 — 2026-11-26

First public release.

- Three modes: course, docs (architecture tour) and story (project history), all with `inside` deep dives.
- `validate`, `build`, `snapshot` and `harvest` scripts, also exposed as `npx iso-explainer <command>`.
- `npx iso-explainer install` for Claude Code (`--project`, `--dir`, `--force`); the open `skills` CLI for other agents; a claude.ai ZIP attached to each GitHub release.
- `snapshot` falls back to an installed Chrome/Edge when Playwright's Chromium is missing.
- Long lesson titles and subtitles wrap to two lines instead of being cut off; the phone legend scrolls instead of clipping.
