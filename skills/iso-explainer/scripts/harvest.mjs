#!/usr/bin/env node
// Collect the raw material of a project's story into one chronological, redacted dossier.
//   node scripts/harvest.mjs <repo> [--out dossier] [--since 2025-01-01] [--until 2026-12-31]
//        [--sessions none|auto|<dir>[,<dir>…]] [--max-chars 60000]
//   node scripts/harvest.mjs <repo> --mode docs [--out structure] [--id <id>] [--title <name>]
// Docs mode reads the repo's structure instead (lib/structure.mjs): <out>.md (read this), <out>.json and
// <out>.course.json, a docs-mode course skeleton to start from. Story mode (default) is described below.
// Agent sessions are read only when asked (--sessions auto, or folders): they can hold private conversations.
// Exit code 3 when nothing was found (empty dossier or structure), so the agent knows to look elsewhere.
// Sources:
//   • decision records: ADRs, RFCs, design docs (MADR / Nygard / free-form markdown), ARCHITECTURE, CHANGELOG, CLAUDE.md, AGENTS.md
//   • git: tags, merges (PRs), commits that touch infra/deps/migrations, commits whose message signals a decision
//   • agent sessions: Claude Code (~/.claude/projects), Codex CLI (~/.codex/sessions), or any folder of .jsonl/.json/.md exports
// Writes <out>.md (read this) and <out>.json (everything, structured). Secrets are masked before writing.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { collectStructure, skeletonCourse, structureMarkdown } from './lib/structure.mjs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const repo = path.resolve(args.find((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--')) || '.');
const mode = opt('--mode', 'story');
if (!['story', 'docs'].includes(mode)) { console.error('--mode must be story or docs'); process.exit(2); }
const out = path.resolve(opt('--out', mode === 'docs' ? 'structure' : 'dossier'));
const since = opt('--since', null), until = opt('--until', null);
const maxChars = +opt('--max-chars', 60000);
const sessionsOpt = opt('--sessions', 'none');
if (!fs.existsSync(repo)) { console.error(`repo not found: ${repo}`); process.exit(2); }
fs.mkdirSync(path.dirname(out), { recursive: true });

if (mode === 'docs') {
  const st = collectStructure(repo), n = Object.keys(st.entities).length;
  const id = opt('--id', path.basename(repo).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'system');
  const shown = path.relative(process.cwd(), out);
  fs.writeFileSync(`${out}.json`, JSON.stringify(st, null, 2));
  fs.writeFileSync(`${out}.md`, structureMarkdown(st));
  if (n) fs.writeFileSync(`${out}.course.json`, JSON.stringify(skeletonCourse(st, { id, title: opt('--title', path.basename(repo)) }), null, 2) + '\n');
  console.log(n ? `✓ ${shown}.md · ${n} candidate component(s), ${Object.keys(st.links).length} link(s) from ${st.sources.length} file(s) · skeleton ${shown}.course.json`
    : '✗ no components found (no service manifests, compose, Kubernetes or .env examples): read the code and write the course by hand');
  process.exit(n ? 0 : 3);
}

/* ── helpers ── */
const SECRET = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, '[private key removed]'],
  [/\b(sk|pk|rk)-[A-Za-z0-9_-]{16,}\b/g, '[secret]'], [/\b(sk|rk)_(live|test)_[A-Za-z0-9]{10,}\b/g, '[secret]'], [/\bwhsec_[A-Za-z0-9]{20,}\b/g, '[secret]'], [/\bsk-ant-[A-Za-z0-9_-]{10,}\b/g, '[secret]'],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}\b/g, '[secret]'], [/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, '[secret]'],
  [/\bAKIA[0-9A-Z]{16}\b/g, '[secret]'], [/\bxox[abprs]-[A-Za-z0-9-]{10,}\b/g, '[secret]'], [/\bAIza[0-9A-Za-z_-]{30,}\b/g, '[secret]'],
  [/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g, '[jwt]'],
  [/\b(bearer)\s+[A-Za-z0-9._~+/-]{16,}=*/gi, '$1 [secret]'],
  [/\b([a-z][a-z0-9+.-]*:\/\/)([^:\s/@]+):([^@\s/]+)@/gi, '$1$2:[password]@'],
  [/\b([A-Za-z0-9_]*(?:api[_-]?key|secret|token|password|passwd|senha|access[_-]?key)[A-Za-z0-9_]*["']?\s*[:=]\s*)(["']?)[^\s"'`]{6,}\2/gi, '$1[secret]'],
];
const redact = (s) => SECRET.reduce((acc, [re, rep]) => acc.replace(re, rep), String(s ?? ''));
const clip = (s, n) => { s = String(s ?? '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };
const day = (d) => { if (d == null || d === '') return null; const t = new Date(typeof d === 'number' && d < 1e12 ? d * 1000 : d); return isNaN(t) || t.getUTCFullYear() < 1995 ? null : t.toISOString().slice(0, 10); };
const inRange = (d) => !!d && (!since || d >= since) && (!until || d <= until);
const git = (...a) => { try { return execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
const hasGit = !!git('rev-parse', '--git-dir').trim();
const rel = (f) => path.relative(repo, f).split(path.sep).join('/'); // same on Windows and Linux

// Words that tend to mark a decision, a motivation or a turning point (pt + en).
const SIGNAL = /\b(decid\w*|decis[aã]o|decision|optamos|escolhemos|vamos usar|trocar|troca(mos)?|migr\w+|substitu\w+|adot\w+|adopt\w*|replace\w*|switch\w*|instead of|em vez de|ao inv[eé]s|trade-?off|porque|because|motiv\w+|raz[aã]o|reason|problema|problem|incident\w*|outage|ca[ií]u|fora do ar|lento|slow|timeout|gargalo|bottleneck|falh\w+|fail\w*|bug|alternativ\w+|considered|descart\w+|rejeit\w+|reject\w*|ADR|RFC|arquitetura|architecture|refator\w*|refactor\w*|escal\w+|scal\w+|performance|lat[eê]ncia|latency|custo|cost|seguran[cç]a|security|breaking)\b/i;
const INFRA = /(^|\/)(docker-compose[^/]*\.ya?ml|Dockerfile[^/]*|compose\.ya?ml|.*\.tf|.*\.tfvars|helm\/|charts\/|k8s\/|kubernetes\/|\.github\/workflows\/|\.gitlab-ci\.yml|vercel\.json|netlify\.toml|fly\.toml|render\.yaml|serverless\.ya?ml|nginx[^/]*\.conf|Procfile|package\.json|requirements\.txt|pyproject\.toml|go\.mod|Cargo\.toml|pom\.xml|build\.gradle|.*migrations?\/|prisma\/schema\.prisma|schema\.sql)/i;

/* ── 1. decision records & docs ── */
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'out', '.next', '.nuxt', 'vendor', 'target', '.venv', 'venv', '__pycache__', 'coverage', '.turbo', '.cache']);
const DIR_HINT = /(^|\/)(adr|adrs|decisions?|decision-records?|architecture|arquitetura|rfcs?|design|design-docs|proposals?|postmortems?|incidents?)(\/|$)/i;
const FILE_HINT = /^(adr|rfc|dr)[-_ ]?\d+|^\d{3,4}[-_].+\.(md|mdx|adoc)$/i;
const TOP_FILES = /^(ARCHITECTURE|ARQUITETURA|CHANGELOG|HISTORY|CLAUDE|AGENTS|GEMINI|DECISIONS|README)\.(md|mdx)$/i;
function walk(dir, depth = 0, acc = []) {
  if (depth > 7) return acc;
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const e of ents) {
    if (e.name.startsWith('.') && e.name !== '.github') continue;
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP.has(e.name)) walk(f, depth + 1, acc); }
    else if (/\.(md|mdx|adoc|txt)$/i.test(e.name)) {
      const r = rel(f);
      if (DIR_HINT.test(path.dirname(r)) || FILE_HINT.test(e.name) || (depth <= 1 && TOP_FILES.test(e.name))) acc.push(f);
    }
  }
  return acc;
}
const SECTION = [
  ['context', /^(context|contexto|context and problem statement|problem|problema|motiva\w*|background|situa[cç][aã]o|why|por ?qu[eê])/i],
  ['decision', /^(decision|decis[aã]o|decision outcome|chosen option|resolution|solu[cç][aã]o|proposal|proposta)/i],
  ['alternatives', /^(considered options|options|alternatives|alternativas|op[cç][oõ]es|rejected)/i],
  ['consequences', /^(consequences|consequ[eê]ncias|pros and cons|trade-?offs|impact|impacto|risks?|riscos?)/i],
  ['status', /^(status|estado)/i],
];
function parseRecord(file) {
  const raw = redact(fs.readFileSync(file, 'utf8'));
  const lines = raw.split(/\r?\n/);
  const title = (lines.find((l) => /^#\s+/.test(l)) || path.basename(file)).replace(/^#\s+/, '').trim();
  const rec = { file: rel(file), title, kind: /rfc/i.test(file) ? 'rfc' : /post-?mortem|incident/i.test(file) ? 'postmortem' : DIR_HINT.test(rel(file)) || FILE_HINT.test(path.basename(file)) ? 'adr' : 'doc', sections: {} };
  let cur = null, buf = [];
  const flush = () => { if (cur) rec.sections[cur] = clip(buf.join(' '), cur === 'status' ? 60 : 900); buf = []; };
  for (const l of lines) {
    const h = /^#{2,4}\s+(.+)/.exec(l) || /^\*\*(.+?)\*\*:?\s*$/.exec(l);
    if (h) { const key = SECTION.find(([, re]) => re.test(h[1].trim()))?.[0]; flush(); cur = key || null; continue; }
    const inline = /^(status|estado|date|data|deciders|decisores)\s*:\s*(.+)$/i.exec(l.replace(/^[-*]\s*/, '').replace(/\*\*/g, ''));
    if (inline) { const k = inline[1].toLowerCase(); if (/status|estado/.test(k)) rec.sections.status = clip(inline[2], 60); else if (/date|data/.test(k)) rec.date = day(inline[2]) || rec.date; else rec.deciders = clip(inline[2], 120); continue; }
    if (cur) buf.push(l);
  }
  flush();
  rec.date ||= day((/\b(20\d{2}-\d{2}-\d{2})\b/.exec(raw) || [])[1]);
  if (!rec.date && hasGit) rec.date = git('log', '--diff-filter=A', '--follow', '--format=%ad', '--date=short', '--', file).trim().split('\n').pop() || null;
  if (!Object.keys(rec.sections).length) rec.excerpt = clip(lines.filter((l) => l.trim() && !/^#/.test(l)).join(' '), 700);
  return rec;
}
const records = walk(repo).map(parseRecord).filter((r) => !r.date || inRange(r.date) || (!since && !until));
records.sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'));

/* ── 2. git history ── */
const gitData = { tags: [], merges: [], infra: [], signals: [], months: {} };
if (hasGit) {
  const range = [...(since ? [`--since=${since}`] : []), ...(until ? [`--until=${until}`] : [])];
  for (const l of git('for-each-ref', '--sort=creatordate', '--format=%(creatordate:short)|%(refname:short)|%(subject)', 'refs/tags').split('\n').filter(Boolean)) {
    const [d, name, subj] = l.split('|'); if (inRange(d) || (!since && !until)) gitData.tags.push({ date: d, name, subject: redact(clip(subj, 160)) });
  }
  const SEP = '\u001e';
  const log = git('log', '--no-color', '--date=short', `--format=${SEP}%h|%ad|%an|%P|%s|%b`, '--name-only', '-n', '4000', ...range);
  for (const chunk of log.split(SEP).filter((c) => c.trim())) {
    const [head, ...rest] = chunk.split('\n');
    const [hash, date, author, parents, subject, ...bodyStart] = head.split('|');
    const files = rest.filter((l) => l.trim() && !l.includes('|')).map((l) => l.trim());
    const body = redact(clip(bodyStart.join('|') + ' ' + rest.filter((l) => !files.includes(l.trim())).join(' '), 400));
    gitData.months[date.slice(0, 7)] = (gitData.months[date.slice(0, 7)] || 0) + 1;
    const c = { hash, date, author, subject: redact(clip(subject, 200)) };
    if (parents.trim().split(' ').length > 1) gitData.merges.push({ ...c, body });
    const infra = files.filter((f) => INFRA.test(f));
    if (infra.length) gitData.infra.push({ ...c, files: infra.slice(0, 6) });
    else if (SIGNAL.test(subject) || /^(feat|refactor|perf)(\(.+\))?!?:/i.test(subject)) gitData.signals.push({ ...c, body });
  }
  for (const k of ['merges', 'infra', 'signals']) gitData[k].reverse();
}

/* ── 3. agent sessions ── */
const home = os.homedir();
const encodeClaude = (p) => p.replace(/[^A-Za-z0-9]/g, '-');
function listFiles(dir, re, depth = 0, acc = []) {
  if (depth > 5) return acc;
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const e of ents) { const f = path.join(dir, e.name); if (e.isDirectory()) listFiles(f, re, depth + 1, acc); else if (re.test(e.name)) acc.push(f); }
  return acc;
}
function textOf(content) {
  if (content == null) return '';
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) return content.map((c) => (typeof c === 'string' ? c : c?.type === 'text' || c?.type === 'input_text' || c?.type === 'output_text' ? c.text : '')).filter(Boolean).join('\n');
  if (typeof content === 'object') return content.text || '';
  return '';
}
// Normalize one JSONL line from Claude Code, Codex (old + new rollout format) or anything similar.
function normalize(o) {
  const ts = o.timestamp || o.ts || o.created_at || o.time || null;
  if (o.type === 'summary' && o.summary) return { ts, role: 'summary', text: o.summary };
  if (o.type === 'session_meta' || o.type === 'meta') return { ts, meta: o.payload || o };
  const p = o.type === 'response_item' || o.type === 'event_msg' ? o.payload || {} : o;
  if (p.type === 'user_message' && p.message) return { ts, role: 'user', text: p.message };
  if (p.type === 'agent_message' && p.message) return { ts, role: 'assistant', text: p.message };
  const m = p.message && typeof p.message === 'object' ? p.message : p;
  const role = m.role || o.type;
  const files = [];
  if (Array.isArray(m.content)) for (const c of m.content) if (c?.type === 'tool_use' && c.input) { const f = c.input.file_path || c.input.path || c.input.notebook_path; if (f) files.push(f); }
  if (role === 'user' || role === 'assistant') return { ts, role, text: textOf(m.content), files, cwd: o.cwd };
  return { ts, cwd: o.cwd };
}
function readSession(file) {
  let raw; try { raw = fs.readFileSync(file, 'utf8'); } catch { return null; }
  const rows = [];
  if (/\.jsonl$/i.test(file)) { for (const l of raw.split('\n')) { if (!l.trim()) continue; try { rows.push(normalize(JSON.parse(l))); } catch {} } }
  else if (/\.json$/i.test(file)) { try { const j = JSON.parse(raw); const arr = Array.isArray(j) ? j : j.messages || j.history || j.items || []; for (const o of arr) rows.push(normalize(o)); } catch {} }
  else rows.push({ role: 'user', text: raw, ts: fs.statSync(file).mtime.toISOString() });
  const cwd = rows.find((r) => r.cwd)?.cwd || rows.find((r) => r.meta?.cwd)?.meta.cwd || null;
  const msgs = rows.filter((r) => (r.role === 'user' || r.role === 'assistant' || r.role === 'summary') && r.text && !/^\s*<(command|local-command|system-reminder)/.test(r.text));
  if (!msgs.length) return null;
  const times = rows.map((r) => day(r.ts)).filter(Boolean).sort();
  const start = times[0] || day(fs.statSync(file).mtime), end = times.at(-1) || start;
  const firstUser = msgs.find((m) => m.role === 'user');
  const summaries = msgs.filter((m) => m.role === 'summary').map((m) => clip(redact(m.text), 200));
  const snippets = [];
  for (const m of msgs) {
    if (m.role === 'summary' || m === firstUser || snippets.length >= 10) continue;
    for (const para of m.text.split(/\n{2,}/)) {
      if (para.length < 40 || /^```/.test(para.trim()) || !SIGNAL.test(para)) continue;
      snippets.push({ role: m.role, text: clip(redact(para), 360) });
      if (snippets.length >= 10) break;
    }
  }
  const files = [...new Set(rows.flatMap((r) => r.files || []))].map((f) => (cwd && f.startsWith(cwd) ? path.relative(cwd, f) : f));
  return { file, cwd, start, end, messages: msgs.length, prompt: firstUser ? clip(redact(firstUser.text), 300) : '', summaries, snippets, files: files.slice(0, 12) };
}
const sessions = [];
const belongs = (s) => !s.cwd || s.cwd === repo || s.cwd.startsWith(repo + path.sep);
if (sessionsOpt !== 'none') {
  const dirs = sessionsOpt === 'auto' ? [] : sessionsOpt.split(',').map((d) => path.resolve(d.replace(/^~/, home)));
  if (sessionsOpt === 'auto') {
    const cc = path.join(home, '.claude', 'projects');
    if (fs.existsSync(cc)) for (const d of fs.readdirSync(cc)) { const full = path.join(cc, d); if (d === encodeClaude(repo) || d.startsWith(encodeClaude(repo) + '-')) dirs.push(full); else { const f = listFiles(full, /\.jsonl$/)[0]; if (f) { const s = readSession(f); if (s?.cwd && belongs(s)) dirs.push(full); } } }
    const cx = path.join(home, '.codex', 'sessions');
    if (fs.existsSync(cx)) dirs.push(cx);
  }
  const seen = new Set();
  for (const d of dirs) for (const f of listFiles(d, /\.(jsonl|json|md)$/i)) {
    if (seen.has(f)) continue; seen.add(f);
    const s = readSession(f);
    if (!s || !inRange(s.start) && (since || until)) continue;
    if (sessionsOpt === 'auto' && f.includes(`${path.sep}.codex${path.sep}`) && !(s.cwd && belongs(s))) continue;
    sessions.push(s);
  }
  sessions.sort((a, b) => a.start.localeCompare(b.start));
}

/* ── 4. timeline + dossier ── */
const timeline = [
  ...records.filter((r) => r.date).map((r) => ({ date: r.date, kind: r.kind, title: r.title, ref: r.file, status: r.sections.status })),
  ...gitData.tags.map((t) => ({ date: t.date, kind: 'tag', title: `${t.name}${t.subject ? ` — ${t.subject}` : ''}` })),
  ...gitData.merges.map((m) => ({ date: m.date, kind: 'pr', title: m.subject, ref: m.hash })),
  ...gitData.infra.map((c) => ({ date: c.date, kind: 'infra', title: c.subject, ref: `${c.hash} · ${c.files.join(', ')}` })),
  ...gitData.signals.map((c) => ({ date: c.date, kind: 'commit', title: c.subject, ref: c.hash })),
  ...sessions.map((s) => ({ date: s.start, kind: 'session', title: s.summaries[0] || s.prompt, ref: path.basename(s.file) })),
].sort((a, b) => a.date.localeCompare(b.date));

const name = path.basename(repo);
const span = timeline.length ? `${timeline[0].date} → ${timeline.at(-1).date}` : '—';
let md = `# Dossier: ${name}\n\nGenerated by iso-explainer/harvest on ${new Date().toISOString().slice(0, 10)} · period ${span}\n`;
md += `Sources: ${records.length} decision/architecture documents · ${hasGit ? `${Object.values(gitData.months).reduce((a, b) => a + b, 0)} commits (${gitData.tags.length} tags, ${gitData.merges.length} merges, ${gitData.infra.length} infra changes, ${gitData.signals.length} commits that signal a decision)` : 'no git'} · ${sessions.length} agent sessions\n`;
md += `\n> Secrets were masked. Treat session excerpts as evidence, not fact: confirm in the code or ADR before stating it.\n`;
md += `\n## Timeline\n\n${timeline.map((e) => `- ${e.date} · **${e.kind}** · ${clip(e.title, 140)}${e.status ? ` _(${e.status})_` : ''}${e.ref ? ` — \`${clip(e.ref, 90)}\`` : ''}`).join('\n') || '_empty_'}\n`;
md += `\n## Decision records and documents\n`;
for (const r of records) {
  md += `\n### ${r.title}\n\`${r.file}\` · ${r.kind}${r.date ? ` · ${r.date}` : ''}${r.sections.status ? ` · status: ${r.sections.status}` : ''}${r.deciders ? ` · ${r.deciders}` : ''}\n`;
  for (const k of ['context', 'decision', 'alternatives', 'consequences']) if (r.sections[k]) md += `- **${k}**: ${r.sections[k]}\n`;
  if (r.excerpt) md += `- ${r.excerpt}\n`;
}
if (sessions.length) {
  md += `\n## Agent sessions\n`;
  for (const s of sessions) {
    md += `\n### ${s.start}${s.end !== s.start ? ` → ${s.end}` : ''} · ${path.basename(s.file)} (${s.messages} messages)\n`;
    if (s.prompt) md += `- **first request**: ${s.prompt}\n`;
    for (const x of s.summaries.slice(0, 3)) md += `- **summary**: ${x}\n`;
    for (const x of s.snippets) md += `- _${x.role}_: ${x.text}\n`;
    if (s.files.length) md += `- files edited: ${s.files.map((f) => `\`${f}\``).join(', ')}\n`;
  }
}
if (hasGit) {
  md += `\n## Git\n\nCommits per month: ${Object.entries(gitData.months).sort().map(([m, n]) => `${m}: ${n}`).join(' · ')}\n`;
  if (gitData.infra.length) md += `\n### Infrastructure and dependency changes\n${gitData.infra.map((c) => `- ${c.date} \`${c.hash}\` ${c.subject} — ${c.files.join(', ')}`).join('\n')}\n`;
  if (gitData.merges.length) md += `\n### Merges / PRs\n${gitData.merges.map((c) => `- ${c.date} \`${c.hash}\` ${c.subject}${c.body ? ` — ${clip(c.body, 160)}` : ''}`).join('\n')}\n`;
  if (gitData.signals.length) md += `\n### Commits that signal a decision\n${gitData.signals.map((c) => `- ${c.date} \`${c.hash}\` ${c.subject}`).join('\n')}\n`;
}
if (md.length > maxChars) md = md.slice(0, maxChars) + `\n\n…(cut at ${maxChars} characters; use --since/--until or read ${path.basename(out)}.json)\n`;

fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(`${out}.md`, md);
fs.writeFileSync(`${out}.json`, JSON.stringify({ repo, generated: new Date().toISOString(), timeline, records, git: gitData, sessions }, null, 2));
console.log(`✓ ${path.relative(process.cwd(), out)}.md (${(md.length / 1024).toFixed(0)} KB) · ${records.length} docs · ${timeline.length} events · ${sessions.length} sessions${hasGit ? '' : ' · no git'}`);
if (!records.length && !timeline.length && !sessions.length) {
  console.error('✗ empty dossier: no decision records, git history or sessions in range. Check the repo path and --since/--until, pass --sessions auto or a folder of exports, or ask the user for the history.');
  process.exit(3);
}
