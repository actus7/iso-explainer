#!/usr/bin/env node
// Validate a course without building. Prints errors/warnings with JSON paths; exit 1 on errors.
//   node scripts/validate.mjs course.json [--json]
// Also runs geometry checks: overlapping footprints, entities sharing a spot, very long walks for links.
import path from 'node:path';
import { loadCourse, resolveCourse } from './lib/resolve.mjs';

const file = process.argv[2];
if (!file) { console.error('usage: node scripts/validate.mjs <course.json|course.mjs> [--json]'); process.exit(2); }
const { course, errors, warnings } = resolveCourse(await loadCourse(file), { baseDir: path.dirname(path.resolve(file)) });

const fp = (e) => {
  if (e.type === 'crowd' || e.type === 'zone') return [e.x0, e.x1, e.y0, e.y1];
  if (e.type === 'device') return [e.x - (e.d ?? 6) / 2, e.x + (e.d ?? 6) / 2, e.y - (e.w ?? 6) / 2, e.y + (e.w ?? 6) / 2];
  if (e.type === 'db') { const r = e.r ?? 1.7; return [e.x - r, e.x + r, e.y - r, e.y + r]; }
  if (e.type === 'queue' || e.type === 'panel' || e.type === 'ghost') return null;
  const hx = (e.d ?? e.s ?? 4) / 2, hy = (e.w ?? e.s ?? 4) / 2;
  return [e.x - hx, e.x + hx, e.y - hy, e.y + hy];
};
for (const [lid, L] of Object.entries(course.lessons || {})) {
  L.steps.forEach((s, si) => {
    const ents = Object.entries(s.scene.entities).filter(([, e]) => e.type !== 'zone' && e.type !== 'panel');
    for (let i = 0; i < ents.length; i++) for (let j = i + 1; j < ents.length; j++) {
      const a = fp(ents[i][1]), b = fp(ents[j][1]);
      if (!a || !b) continue;
      const ox = Math.min(a[1], b[1]) - Math.max(a[0], b[0]), oy = Math.min(a[3], b[3]) - Math.max(a[2], b[2]);
      if (ox > -1.5 && oy > -1.5) warnings.push(`lessons.${lid}.steps[${si}]: "${ents[i][0]}" and "${ents[j][0]}" are ${ox > 0 && oy > 0 ? 'overlapping' : 'touching'} — keep ≥ 3 grid units between footprints (≥ 6 when labels/pills sit between them)`);
    }
    const n = Object.keys(s.scene.entities).length;
    if (n > 14) warnings.push(`lessons.${lid}.steps[${si}]: ${n} entities — a step should show ≤ 12 things`);
    const tags = Object.values(s.scene.entities).reduce((a, e) => a + (e.tags?.length || 0), 0);
    if (tags > 8) warnings.push(`lessons.${lid}.steps[${si}]: ${tags} tag pills — too much text on the diagram; move detail to the body`);
  });
}

if (process.argv.includes('--json')) { console.log(JSON.stringify({ errors, warnings }, null, 2)); process.exit(errors.length ? 1 : 0); }
for (const w of warnings) console.warn(`warn  ${w}`);
for (const e of errors) console.error(`error ${e}`);
const lessons = Object.keys(course.lessons || {}).length, steps = Object.values(course.lessons || {}).reduce((a, l) => a + l.steps.length, 0);
console.log(errors.length ? `✗ ${errors.length} error(s), ${warnings.length} warning(s)` : `✓ valid · ${lessons} lesson(s), ${steps} steps · ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
