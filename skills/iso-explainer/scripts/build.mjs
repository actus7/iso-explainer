#!/usr/bin/env node
// Compile a course (JSON or .mjs default export) into ONE self-contained HTML file.
//   node scripts/build.mjs course.json [-o out.html] [--fonts inline|google|none] [--force]
// Default output: the explainer's own folder, .iso-explainer/<id>/index.html (see defaultOut).
// Exit code 1 on validation errors (unless --force). Warnings are printed but never block.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkCourse } from './lib/resolve.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const RT = path.join(HERE, '..', 'assets', 'runtime');
const FONTS = path.join(HERE, '..', 'assets', 'fonts');

const args = process.argv.slice(2);
const opt = (name, d) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : d; };
const input = args.find((a, i) => !a.startsWith('-') && !['-o', '--fonts'].includes(args[i - 1]));
if (!input) { console.error('usage: node scripts/build.mjs <course.json|course.mjs> [-o out.html] [--fonts inline|google|none] [--force]'); process.exit(2); }
const fontMode = opt('--fonts', 'inline');

const { course, errors, warnings, customLooks = [] } = await checkCourse(input);
for (const w of warnings) console.warn(`warn  ${w}`);
for (const e of errors) console.error(`error ${e}`);
if (errors.length && !args.includes('--force')) { console.error(`\n✗ ${errors.length} error(s). Fix them (or pass --force).`); process.exit(1); }

// Every explainer lives in its own folder: .iso-explainer/<id>/{course.json, index.html, shots/}. A course
// already in such a folder builds beside itself; any other course builds into ./.iso-explainer/<meta.id>/.
const DIR = '.iso-explainer';
function defaultOut() {
  const dir = path.dirname(path.resolve(input));
  if (path.basename(path.dirname(dir)) === DIR) return path.join(dir, 'index.html');
  const id = String(course.meta?.id || 'course').toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '') || 'course';
  return path.resolve(DIR, id, 'index.html');
}
const outFile = path.resolve(opt('-o') ?? defaultOut());

// ── bundle runtime: each file becomes an IIFE "module"; imports become destructuring ──
function bundle(files) {
  let code = '';
  for (const f of files) {
    let src = fs.readFileSync(path.join(RT, f), 'utf8');
    const name = '__' + f.replace(/\W/g, '_');
    const exported = [...src.matchAll(/^export\s+(?:const|let|function|class)\s+([A-Za-z_$][\w$]*)/gm)].map((m) => m[1]);
    src = src.replace(/^import\s+\{([^}]+)\}\s+from\s+'\.\/([\w.-]+)';?\s*$/gm, (m, names, from) => `const {${names}} = __${from.replace(/\W/g, '_')};`);
    src = src.replace(/^export\s+(?=(const|let|function|class)\s)/gm, '');
    code += `const ${name} = (() => {\n${src}\nreturn { ${exported.join(', ')} };\n})();\n`;
  }
  return code;
}
// Inline <script> safety: "</script" ends the element early and "<!--" can swallow the rest of it.
// Escaping both is harmless inside JS strings, templates, regexes and JSON.
const inlineSafe = (src) => src.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\u0021--');
// The course's own looks (already loaded and test-drawn by checkCourse) register between the catalogue
// and the engine: each file's default export becomes a function called with the same toolkit.
const custom = customLooks.map(({ file, source }, i) => `// look file: ${path.basename(file)}
const __custom_${i} = (() => {
${source.replace(/^\s*export\s+default\s+/m, 'return ')}
})()({ kit: __kit_js, core: __looks_core_js });
Object.assign(__looks_js.LOOKS, __custom_${i}.looks); Object.assign(__looks_js.GLYPH_LOOK, __custom_${i}.glyphs || {});
`).join('');
const js = inlineSafe(bundle(['icons.js', 'kit.js', 'looks-core.js', 'looks-more.js', 'looks.js']) + custom + bundle(['engine.js', 'app.js']));
const css = fs.readFileSync(path.join(RT, 'styles.css'), 'utf8');

let fonts = '';
if (fontMode === 'inline') {
  // one variable font (weights 100–800, Latin subset, from @fontsource-variable/jetbrains-mono) instead of five static files
  const b64 = fs.readFileSync(path.join(FONTS, 'jetbrains-mono-latin-wght-normal.woff2')).toString('base64');
  fonts = `@font-face{font-family:"JetBrains Mono";font-style:normal;font-weight:100 800;font-display:swap;src:url(data:font/woff2;base64,${b64}) format("woff2")}`;
} else if (fontMode === 'google') {
  fonts = `@import url("https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600;700;800&display=swap");`;
}

const meta = course.meta || {};
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const title = meta.title || 'Interactive course';
const description = meta.description || meta.tagline || '';
const og = [
  ['og:type', 'website'], ['og:title', title], ['og:description', description], ['og:site_name', meta.brand?.name || title],
  meta.url && ['og:url', meta.url], meta.ogImage && ['og:image', meta.ogImage],
].filter(Boolean).map(([k, v]) => `<meta property="${k}" content="${esc(v)}" />`).join('\n    ')
  + `\n    <meta name="twitter:card" content="${meta.ogImage ? 'summary_large_image' : 'summary'}" />`;
const favicon = meta.favicon || 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M16 5 27 10.5 16 16 5 10.5Z" fill="#fcd4ad" stroke="#1d1b18" stroke-width="2" stroke-linejoin="round"/><path d="M5 16.5 16 22l11-5.5M5 21.5 16 27l11-5.5" fill="none" stroke="#1d1b18" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>');
const json = inlineSafe(JSON.stringify(course)).replace(/[\u2028\u2029]/g, (c) => (c === '\u2028' ? '\\u2028' : '\\u2029'));

const html = fs.readFileSync(path.join(RT, 'template.html'), 'utf8')
  .replaceAll('{{LANG}}', esc((meta.locale || 'en').split('-')[0]))
  .replaceAll('{{TITLE}}', esc(title))
  .replaceAll('{{DESCRIPTION}}', esc(description))
  .replaceAll('{{FAVICON}}', esc(favicon))
  .replaceAll('{{COURSE_ID}}', esc(course.meta.id))
  .replace('{{OG}}', () => og)
  .replace('{{FONTS}}', () => fonts)
  .replace('{{CSS}}', () => css)
  .replace('{{COURSE_JSON}}', () => json)
  .replace('{{JS}}', () => js);

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, html);
const n = Object.values(course.lessons).reduce((a, l) => a + l.steps.length, 0);
console.log(`✓ ${path.relative(process.cwd(), outFile)} · ${Object.keys(course.lessons).length} lesson(s), ${n} steps · ${(html.length / 1024).toFixed(0)} KB${warnings.length ? ` · ${warnings.length} warning(s)` : ''}`);

// .iso-explainer/ stays out of git unless the user wants it versioned. While it is neither ignored nor
// tracked, say so: the agent asks the user once (SKILL.md, step 7). Outside a git repo, nothing to ask.
const parts = outFile.split(path.sep), at = parts.lastIndexOf(DIR);
if (at > 0) {
  const root = parts.slice(0, at + 1).join(path.sep);
  const git = (...a) => spawnSync('git', a, { cwd: path.dirname(root), encoding: 'utf8' });
  const ignored = git('check-ignore', '-q', root), tracked = git('ls-files', '--', root);
  if (ignored.status === 1 && tracked.status === 0 && !tracked.stdout.trim()) {
    console.log(`note: ${DIR}/ is neither in .gitignore nor versioned. Ask the user whether to version it. No: add "${DIR}/" to .gitignore. Yes: commit it and ignore "${DIR}/*/shots/" (audit screenshots).`);
  }
}
