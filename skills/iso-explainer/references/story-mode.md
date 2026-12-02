# Story mode: how the system got here

The same stage, telling the **evolution** of the project: each step is a dated moment (a milestone, an incident, a decision, a consequence) and the architecture on the stage is the one from that moment. The audience leaves knowing not only *how* it works, but **why it is this way**.

Enable with `"meta": { "mode": "story" }`. Example: `examples/orders-story.story.json`.

## Workflow

1. **Collect the material**: `node SKILL_DIR/scripts/harvest.mjs <repo> --out .iso-explainer/<id>/dossier` (options below). Read `dossier.md` in full.
2. **Read what the dossier points to**: open the cited ADRs/RFCs, the infra commits (`git show <hash> --stat`), the current code. The dossier is an index and evidence, not the truth.
3. **Build the timeline** in eras (chapters = `lessons`): MVP, first crisis, scale, reliability, migration X… 3–6 steps per chapter.
4. **For each turning point**, write the step: what hurt (`incident`/`motivation`), what was decided (`decision` with the record), what changed (`consequence`). The scene changes with it: the new piece enters, the old one leaves, `ghost` for what was considered and discarded.
5. **Cite the sources** in each step. No source → say in the text that it is a reconstruction ("from the commit history, probably…").
6. **Close** with a `learning`/`milestone` step "Today" and a `panel` with the summarized timeline.
7. Validate (the validator warns when `date` and `sources` are missing in decision/incident steps), build, check with a snapshot.

## The harvester (`scripts/harvest.mjs`)

```bash
node scripts/harvest.mjs ../my-project --out .iso-explainer/history/dossier     # decision records + git
node scripts/harvest.mjs ../my-project --since 2025-01-01 --until 2025-12-31
node scripts/harvest.mjs ../my-project --sessions auto                          # also the agent sessions found for this project
node scripts/harvest.mjs ../my-project --sessions ~/exports/chats,~/notes       # extra folders (.jsonl/.json/.md)
```

Agent sessions are **opt-in**: they can hold private conversations, so ask the user before passing `--sessions auto` or a folder. Exit code **3** means the dossier came out empty (no records, git or sessions in range): check the path and dates, or ask the user where the history lives.

| Source | What it extracts |
|---|---|
| ADRs, RFCs, design docs, postmortems (`docs/adr`, `decisions/`, `rfcs/`, `ADR-001.md`, `0003-*.md`…), ARCHITECTURE, CHANGELOG, CLAUDE.md, AGENTS.md, README | title, status, date (from the file or its first commit), Context / Decision / Alternatives / Consequences sections (MADR, Nygard or free-form) |
| git | tags, merges (PRs), commits touching infra/deps/migrations (docker-compose, Dockerfile, Terraform, k8s/Helm, CI, package.json, migrations…), commits with a decision signal, commits per month (reads the 4000 most recent commits) |
| **Claude Code** sessions (`~/.claude/projects/<project-folder>`) | date, initial request, summaries, excerpts with a decision/motivation signal, edited files |
| **Codex CLI** sessions (`~/.codex/sessions`, filtered by the project `cwd`) | same |
| Any folder (`--sessions dir`) | `.jsonl`/`.json` of exported chats (Cursor, Gemini, ChatGPT…) and `.md` notes |

Output: `dossier.md` (for reading; cut at `--max-chars`, default 60 000) and `dossier.json` (everything, structured). **Secrets are masked** as `[secret]` (API keys including Stripe `sk_live_`/`rk_live_`/`whsec_`, GitHub/Slack/Google/AWS keys, JWTs, bearer tokens, passwords in URLs, and any `NAME=value` whose name holds secret/token/password/api key, such as `AWS_SECRET_ACCESS_KEY=`). Still, review before publishing: customer names, personal data and incident details may need to go.

## Step fields in story mode

```jsonc
{
  "short": "ADR-003",
  "date": "Mar 4, 2025",             // shown in the panel and under the label on the timeline
  "chapter": "decision",             // motivation | context | incident | decision | alternative | consequence | migration | milestone | learning
  "title": "Take billing out of the request",
  "body": ["What led to the decision, in 1–2 paragraphs."],
  "decision": {                      // decision record (its own card in the panel)
    "id": "ADR-003", "status": "accepted", "date": "2025-03-04",   // accepted | proposed | superseded | rejected | deprecated
    "context": "What hurt.",
    "decision": "What was decided.",
    "alternatives": [{ "name": "Raise the timeout", "why": "the customer would still wait 8 s" }],
    "consequences": ["+ checkout in ~200 ms", "- asynchronous confirmation", "~ depends on the PSP"]
  },
  "sources": [                       // chips at the end of the step; url is optional
    { "kind": "adr", "label": "ADR-003 · Asynchronous billing", "url": "https://…" },
    { "kind": "session", "label": "Claude Code session", "note": "Mar 3, 2025" },
    { "kind": "commit", "label": "67966c7 · add redis and worker" }
  ],
  "scene": { … }                     // the architecture AT THAT moment
}
```
`sources.kind`: `adr rfc session commit pr issue incident postmortem doc chat meeting metric link`. On the lesson, `badge: { "text": "Jan – Mar 2025", "icon": "calendar" }` marks the chapter period.

Interface vocabulary: Project · N chapters · Chapter 1 of 3 · Timeline · Decisions in this phase · In the architecture · Sources. No course progress.

## Telling it well

- **Motivation before the decision.** The incident/motivation step shows the pain on the stage (`heat`, `fail`, `slow` packets, bad metrics); only the next step brings the new piece.
- **Alternatives are half the story.** Use `alternatives` with the reason for each rejection; if an alternative was really tried, show it in an `alternative` step (with `ghost` or the piece that leaves later).
- **Honest consequences**: the cost of each decision opens the next chapter (`callout` of type `next`).
- **Period architecture**: do not show pieces before they exist; when migrating, the old piece leaves (or becomes `dim`/`ghost`) in the migration step.
- **Approximate dates are fine** ("Mar 2025"), invented ones are not. If the month is inferred from git, say so.
- **People**: prefer "the team decided"; cite names only if the source is public within the team and the person agrees.
- **Fidelity**: every claim must come from a source in the dossier or from the code. Agent sessions record ideas that were discussed, not necessarily what was done. Confirm in git/code.
