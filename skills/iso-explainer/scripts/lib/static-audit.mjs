// Last rung of the audit ladder: no browser at all. Reads the course embedded in the built page and
// draws every step's entities with the engine's own renderers in Node (they are pure string builders),
// then checks the same things the in-page audit checks on entities: a name plate or pill on another
// one (overlap) or on another entity's body (covers). Link labels, the HUD and clicks need a browser:
// the report says so (method "static"), and make.mjs delivers with a caveat.
// ponytail: camera framing and link-label placement are not simulated; upgrade path is the CDP rung.
import fs from 'node:fs';
import { RENDER, ART, withDefaults } from '../../assets/runtime/engine.js';

export function courseFromHtml(file) {
  const html = fs.readFileSync(file, 'utf8'), start = html.indexOf('window.__COURSE__ = ');
  if (start < 0) throw new Error('not an iso-explainer page (window.__COURSE__ missing)');
  const from = start + 'window.__COURSE__ = '.length;
  return JSON.parse(html.slice(from, html.indexOf(';</script>', from)));
}

const area = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1]));
const shrink = (b, k = 0.2) => { const sx = (b[2] - b[0]) * k, sy = (b[3] - b[1]) * k; return [b[0] + sx, b[1] + sy, b[2] - sx, b[3] - sy]; };

function auditScene(scene, where) {
  const drawn = [];
  for (const [id, raw] of Object.entries(scene.entities || {})) {
    if (['panel', 'zone', 'queue'].includes(raw.type) || (raw.opacity ?? 1) < 0.3) continue;
    try {
      const r = RENDER[raw.type]?.(withDefaults(raw));
      if (r?.boxes?.length) drawn.push({ id, body: shrink(r.boxes[0]), labels: r.boxes.slice(1), dim: (raw.dim || 0) >= 0.5 });
    } catch { /* an entity the static renderer can't draw is left to the browser audits */ }
  }
  const issues = [];
  const live = drawn.filter((d) => !d.dim); // same rule as the in-page audit: dimmed context may be cut
  for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) {
    const a = live[i], b = live[j];
    const ov = Math.max(0, ...a.labels.flatMap((x) => b.labels.map((y) => area(x, y))));
    if (ov > 40) issues.push({ level: 'warn', kind: 'overlap', ids: [a.id, b.id], links: [], msg: `labels of "${a.id}" and "${b.id}" overlap (${Math.round(ov)} px²)${where}` });
  }
  for (const a of live) for (const b of live) {
    if (a === b) continue;
    const ov = Math.max(0, ...a.labels.map((x) => area(x, b.body)));
    if (ov > 60) issues.push({ level: 'warn', kind: 'covers', ids: [a.id, b.id], links: [], msg: `a label of "${a.id}" covers entity "${b.id}" (${Math.round(ov)} px²)${where}` });
  }
  return issues;
}

// Same report shape as snapshot.mjs (no shots), method "static".
export function staticAudit(htmlFile, { lesson, step } = {}) {
  const course = courseFromHtml(htmlFile);
  Object.assign(ART, course.art || {}); // as app.js does: art blocks carry their name on a plate below
  const report = { method: 'static', shots: [], consoleErrors: [], issues: [], failures: [], skipped: 'browser' };
  for (const [lid, L] of Object.entries(course.lessons || {})) {
    if (lesson && lesson !== lid) continue;
    L.steps.forEach((s, i) => {
      if (step && +step !== i + 1) return;
      for (const x of auditScene(s.scene, '')) report.issues.push({ ...x, code: x.kind, lesson: lid, step: i + 1, shot: null });
    });
  }
  for (const [key, ins] of Object.entries(course.insides || {})) (ins.steps || []).forEach((s, i) => {
    for (const x of auditScene(s.scene, ' (inside)')) report.issues.push({ ...x, code: x.kind, inside: key, step: i + 1, shot: null });
  });
  return report;
}
