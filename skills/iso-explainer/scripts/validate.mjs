#!/usr/bin/env node
// Validate a course without building. Prints errors/warnings with JSON paths; exit 1 on errors.
//   node scripts/validate.mjs course.json [--json]
// --json prints { errors, warnings, findings }: findings are { level, code, path, ids, msg } (lib/findings.mjs).
// Also runs geometry checks on every lesson step and every native inside step: overlapping
// footprints, links too short to hold their label, crowded scenes and too many pills.
import { checkCourse } from './lib/resolve.mjs';
import { toFindings } from './lib/findings.mjs';

const file = process.argv.slice(2).find((a) => !a.startsWith('-'));
if (!file) { console.error('usage: node scripts/validate.mjs <course.json|course.mjs> [--json]'); process.exit(2); }
const { course, errors, warnings } = await checkCourse(file);

if (process.argv.includes('--json')) { console.log(JSON.stringify({ errors, warnings, findings: toFindings(errors, warnings) }, null, 2)); process.exit(errors.length ? 1 : 0); }
for (const w of warnings) console.warn(`warn  ${w}`);
for (const e of errors) console.error(`error ${e}`);
const lessons = Object.keys(course.lessons || {}).length, steps = Object.values(course.lessons || {}).reduce((a, l) => a + l.steps.length, 0);
console.log(errors.length ? `✗ ${errors.length} error(s), ${warnings.length} warning(s)` : `✓ valid · ${lessons} lesson(s), ${steps} steps · ${warnings.length} warning(s)`);
process.exit(errors.length ? 1 : 0);
