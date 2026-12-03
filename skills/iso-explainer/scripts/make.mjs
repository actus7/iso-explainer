#!/usr/bin/env node
// make: take a course to a clean, audited index.html on its own.
//   node scripts/make.mjs course.json [--rounds 12] [--no-fix] [--strict] [--no-audit] [--git ignore|version|ask]
// Loop: validate → fix what is presentation (lib/autofix.mjs) → build → audit (--fast until clean, then
// the full delivery audit) → fix from the audit → … Writes make-report.json beside the course:
//   status "ok"             clean: deliver report.html
//   status "needs-content"  only the author can fix what is listed in needsContent (path, code, msg)
//   status "blocked"        engine/page problem (console errors, captures that never settle)
// Fixes never touch content (text, entities, links, steps); every change is listed in report.fixes and
// the course as it was before the first fix is kept in <name>.before-make.json.
// Exit 0 when ok, 1 otherwise, 2 on bad usage.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkCourse } from './lib/resolve.mjs';
import { toFindings } from './lib/findings.mjs';
import { fixTarget, fixable, applyRung, capture, restore } from './lib/autofix.mjs';
import { vectorize } from './vectorize.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : d; };
const file = args.find((a, i) => !a.startsWith('-') && !['--rounds', '--git'].includes(args[i - 1]));
if (!file) { console.error('usage: node scripts/make.mjs <course.json> [--rounds 12] [--no-fix] [--strict] [--no-audit] [--git ignore|version|ask]'); process.exit(2); }
const abs = path.resolve(file), dir = path.dirname(abs);
const rounds = +opt('--rounds', 12), strict = args.includes('--strict'), gitPolicy = opt('--git', 'ask');
const isJson = /\.json$/i.test(abs), noFix = args.includes('--no-fix') || !isJson; // .mjs courses are code: diagnose only
if (!['ignore', 'version', 'ask'].includes(gitPolicy)) { console.error('--git must be ignore, version or ask'); process.exit(2); }

// Warnings that must be gone before delivery (SKILL.md): the rest is advice unless --strict.
const MUST = new Set(['overlap', 'label-gap', 'plain-cube', 'no-inside', 'too-many-entities', 'too-many-pills', 'art', 'look', 'geometry']);
const HINT = {
  'plain-cube': 'give the block the `look` (or `glyph`/`art`) that says what it is, or "look": "box" for states (references/looks.md)',
  'no-inside': 'docs/story: give every main component an `inside` (references/inside.md)',
  'too-many-entities': 'split the step or move detail into a panel',
  'too-many-pills': 'move tag text into the body',
  'body-long': 'shorten the body to ≤ 70 words',
  'story-sources': 'cite the source (ADR, PR, session…) or say it is inferred',
};

const MOBILE_CLIP = 'on a phone the camera stops at zoom 0.3 (smaller text is unreadable; readers pinch and pan): a scene this wide is cut at the edges. Fewer columns fix it: pin the layout in two rows, or show fewer entities in the step (references/layout.md)';

const report = { status: 'ok', course: path.relative(process.cwd(), abs), html: null, rounds: 0, fixes: [], needsContent: [], advice: [], audit: { mode: null, method: null, shots: 0, issues: 0 }, git: null };
const say = (s) => console.log(s);
let src = isJson ? JSON.parse(fs.readFileSync(abs, 'utf8')) : null;
const nextRung = new Map(), exhausted = new Set();
const states = new Map(), fixesOf = new Map(); // per target: what it touched (to put back) and its fixes
const scopeId = (t) => t.scope.inside || t.scope.lesson || '';
let shortLinks = new Set(); // links whose line is shorter than their label (validate): moving the label can't help
let backedUp = false, lastHtml = null, undo = null; // undo: the course before the last round of fixes

const save = () => {
  if (!backedUp) { const bak = abs.replace(/\.json$/i, '.before-make.json'); if (!fs.existsSync(bak)) fs.copyFileSync(abs, bak); backedUp = true; }
  fs.writeFileSync(abs, JSON.stringify(src, null, 2) + '\n');
};
// Applies the next rung of each target once (one rung per target per round). Returns how many applied.
function fixRound(targets, stage) {
  let n = 0, restored = 0;
  const before = JSON.stringify(src), applied = [];
  const seen = new Set(), touched = new Set(); // one change per entity/link per round: re-check before climbing
  for (const t of targets) {
    if (seen.has(t.key) || exhausted.has(t.key) || t.ids.some((id) => touched.has(id))) continue;
    seen.add(t.key);
    t.ids.forEach((id) => touched.add(id));
    let st = states.get(t.key);
    if (!st) { st = { snap: capture(src, t), shifts: [] }; states.set(t.key, st); }
    t.state = st;
    const r = applyRung(src, t, nextRung.get(t.key) ?? 0);
    if (!r) {
      exhausted.add(t.key);
      if (t.code === 'label-gap') exhausted.add(`covers-link|${scopeId(t)}|${[...t.ids].sort().join(',')}`); // same link, same dead end
      const tried = fixesOf.get(t.key) || [];
      if (tried.length) { // nothing on the ladder worked: leave the course as it was before this target
        restore(src, t, st);
        for (const f of tried) f.reverted = true;
        say(`  undo  ${t.code} ${t.ids.join(',')}: no rung fixed it, ${tried.length} change(s) put back`);
        restored++;
      }
      continue;
    }
    nextRung.set(t.key, r.rung + 1);
    report.fixes.push({ round: report.rounds, stage, code: t.code, ids: t.ids, fix: r.did });
    applied.push(report.fixes.at(-1));
    fixesOf.set(t.key, [...(fixesOf.get(t.key) || []), report.fixes.at(-1)]);
    say(`  fix   ${t.code} ${t.ids.join(',')}${t.scope.lesson || t.scope.inside ? ` (${t.scope.inside ? 'inside ' : ''}${t.scope.inside || t.scope.lesson})` : ''}: ${r.did}`);
    n++;
  }
  if (n) undo = { before, applied };
  if (n || restored) save();
  return n;
}

const node = (script, a) => spawnSync(process.execPath, [path.join(HERE, script), ...a], { encoding: 'utf8', cwd: process.cwd() });
function build() {
  const r = node('build.mjs', [abs]);
  if (r.status !== 0) return { error: (r.stderr || r.stdout).trim().split('\n').slice(-5).join('\n') };
  const out = /✓ (.+?) · /.exec(r.stdout)?.[1];
  const note = /note: (.+)/.exec(r.stdout)?.[1] || null;
  return { html: out && path.resolve(out), note };
}
function audit(html, full) {
  const shots = path.join(path.dirname(html), 'shots');
  fs.rmSync(path.join(shots, 'report.json'), { force: true });
  const r = node('snapshot.mjs', [html, '--out', shots, ...(full ? ['--viewport', 'all', '--theme', 'both', '--insides'] : ['--fast'])]);
  const f = path.join(shots, 'report.json');
  if (!fs.existsSync(f)) return { unavailable: (r.stderr || r.stdout).trim().split('\n').slice(-2).join(' ') };
  return JSON.parse(fs.readFileSync(f, 'utf8'));
}
// .iso-explainer/ neither ignored nor versioned: decide by policy instead of stopping to ask.
function gitDecision(html, note) {
  if (!note) return null;
  const isoDir = html.split(path.sep).slice(0, html.split(path.sep).lastIndexOf('.iso-explainer') + 1).join(path.sep);
  const gi = path.join(path.dirname(isoDir), '.gitignore');
  const line = gitPolicy === 'ignore' ? '.iso-explainer/' : gitPolicy === 'version' ? '.iso-explainer/*/shots/' : null;
  if (!line) return { decision: 'ask', note: 'ask the user once whether to version .iso-explainer/ (then rerun with --git ignore or --git version)' };
  const cur = fs.existsSync(gi) ? fs.readFileSync(gi, 'utf8') : '';
  if (!cur.split(/\r?\n/).includes(line)) fs.writeFileSync(gi, `${cur}${cur && !cur.endsWith('\n') ? '\n' : ''}${line}\n`);
  return { decision: gitPolicy, gitignore: path.relative(process.cwd(), gi), added: line };
}

// Course art given as an image: vectorize it (scripts/vectorize.mjs ladder) and point the course at the SVG.
if (!noFix && src?.art && typeof src.art === 'object') {
  for (const [name, p] of Object.entries(src.art)) {
    if (typeof p !== 'string' || !/\.(png|jpe?g|webp)$/i.test(p)) continue;
    // never over an SVG that is already there (the author's own drawing): the tracing gets its own name
    const plain = p.replace(/\.[^.]+$/, '.svg'), svgRel = fs.existsSync(path.resolve(dir, plain)) ? p.replace(/\.[^.]+$/, '.traced.svg') : plain;
    const r = await vectorize(path.resolve(dir, p), path.resolve(dir, svgRel));
    if (r.error) { report.needsContent.push({ code: 'art', path: `art.${name}`, ids: [], msg: `${p} is an image and could not be vectorized: ${r.error}`, hint: 'provide the logo as SVG, or set ISX_VECTORIZE_URL / install vtracer (cargo install vtracer --version 0.6.4)' }); continue; }
    src.art[name] = svgRel; save();
    report.fixes.push({ round: 0, stage: 'art', code: 'art', ids: [], fix: `vectorized ${p} → ${svgRel} (${r.method}${r.dropped.length ? `; removed ${r.dropped.join(', ')}` : ''})` });
    say(`  fix   art ${name}: ${p} → ${svgRel} (${r.method})`);
  }
}

let full = false, retried = false, findings = [];
for (report.rounds = 1; report.rounds <= rounds; report.rounds++) {
  say(`round ${report.rounds}`);
  const chk = await checkCourse(abs);
  findings = toFindings(chk.errors, chk.warnings);
  if (chk.errors.length && undo) { // the last fixes broke the course: undo them, the next round climbs to the next rung
    src = JSON.parse(undo.before); save();
    for (const f of undo.applied) f.reverted = true;
    say(`  undo  ${undo.applied.length} fix(es) that introduced errors`);
    undo = null; report.rounds--; continue;
  }
  undo = null;
  if (chk.errors.length) { report.status = 'needs-content'; break; }
  const vTargets = findings.map(fixTarget);
  shortLinks = new Set(vTargets.filter((t) => t.short).flatMap((t) => t.ids.map((id) => `${scopeId(t)}|${id}`)));
  if (!noFix && fixRound(vTargets.filter(fixable), 'validate')) continue;

  const b = build();
  if (b.error) { report.status = 'blocked'; report.needsContent.push({ code: 'build', msg: b.error }); break; }
  report.html = path.relative(process.cwd(), b.html); lastHtml = b.html;
  report.git = gitDecision(b.html, b.note) || report.git;
  say(`  build ${report.html}`);
  if (args.includes('--no-audit')) { report.audit.mode = 'none'; break; }

  const rep = audit(b.html, full);
  report.audit = { mode: full ? 'full' : 'fast', method: rep.method || null, shots: rep.shots?.length || 0, issues: rep.issues?.length || 0, ...(rep.method === 'static' ? { skipped: 'no browser driver: static audit only (entities; no link labels, HUD or clicks)' } : {}) };
  if (rep.unavailable) { report.audit.skipped = rep.unavailable; say(`  audit skipped: ${rep.unavailable}`); break; }
  say(`  audit ${report.audit.mode}: ${report.audit.shots} shots, ${report.audit.issues} issue(s), ${rep.failures.length} failed capture(s), ${rep.consoleErrors.length} console error(s)`);
  if (rep.consoleErrors.length) { report.status = 'blocked'; report.needsContent.push(...rep.consoleErrors.map((m) => ({ code: 'console', msg: m }))); break; }
  if (rep.failures.length) {
    if (!retried) { retried = true; say('  retrying the audit once (captures that did not settle)'); report.rounds--; continue; }
    report.status = 'blocked'; report.needsContent.push(...rep.failures.map((f) => ({ code: 'capture', msg: `${[f.lesson, f.step, f.inside, f.viewport, f.theme].filter((x) => x != null).join(' · ')}: ${f.reason}` }))); break;
  }
  if (!rep.issues.length) { if (full || rep.method === 'static') break; full = true; continue; }
  const targets = rep.issues.map(fixTarget);
  for (const t of targets) if (t.code === 'covers-link' && t.ids.every((id) => shortLinks.has(`${scopeId(t)}|${id}`))) t.short = true;
  if (!noFix && fixRound(targets.filter(fixable), 'audit')) continue;
  report.status = 'needs-content';
  report.needsContent.push(...[...new Map(rep.issues.map((i) => [`${i.code}|${i.msg}`, i])).values()].map((i) => ({ code: i.code, path: [i.lesson, i.step, i.inside].filter((x) => x != null).join(' · '), ids: [...(i.ids || []), ...(i.links || [])], msg: i.msg, shot: i.shot, ...(i.code === 'clipped' && i.viewport === 'mobile' ? { hint: MOBILE_CLIP } : {}) })));
  break;
}
if (report.rounds > rounds && undo) { // the last round's fixes were never checked: they don't stay
  src = JSON.parse(undo.before); save();
  for (const f of undo.applied) f.reverted = true;
  say(`  undo  ${undo.applied.length} fix(es) from the last round: out of rounds before they could be checked`);
}
if (report.rounds > rounds) {
  const chk = await checkCourse(abs); findings = toFindings(chk.errors, chk.warnings); // the last round fixed things: report the course as it is now
  report.rounds = rounds; if (report.status === 'ok') { report.status = 'needs-content'; report.needsContent.push({ code: 'rounds', msg: `not clean after ${rounds} rounds; see fixes and rerun, or fix by hand` }); } }

// What is left in the validator: errors and must-fix warnings go to the author; the rest is advice.
for (const f of findings) {
  const entry = { code: f.code, path: f.path, ids: f.ids, msg: f.msg, ...(HINT[f.code] ? { hint: HINT[f.code] } : {}) };
  if (f.level === 'error' || strict || MUST.has(f.code)) report.needsContent.push(entry); else report.advice.push(entry);
}
if (report.status === 'ok' && report.needsContent.length) report.status = 'needs-content';
if (report.status === 'ok' && report.audit.skipped) report.caveat = 'built and validated, but not audited in a browser (see audit.skipped)';
report.html ||= lastHtml && path.relative(process.cwd(), lastHtml);

fs.writeFileSync(path.join(dir, 'make-report.json'), JSON.stringify(report, null, 2) + '\n');
say(`\n${report.status === 'ok' ? '✓' : '✗'} ${report.status} · ${report.rounds} round(s) · ${report.fixes.filter((f) => !f.reverted).length} fix(es) · ${report.needsContent.length} for the author · ${report.advice.length} advice → ${path.relative(process.cwd(), path.join(dir, 'make-report.json'))}`);
for (const n of report.needsContent) say(`  todo  ${n.code}${n.path ? ` ${n.path}` : ''}: ${n.msg}${n.hint ? `\n        → ${n.hint}` : ''}`);
if (report.git?.decision === 'ask') say(`  ask   ${report.git.note}`);
if (report.caveat) say(`  note  ${report.caveat}`);
process.exit(report.status === 'ok' ? 0 : 1);
