// Load + resolve an authored course into the fully-expanded runtime shape.
// Authoring conveniences handled here (see references/schema.md):
//   • defs (course- or lesson-level) + `use` / string references for entities & links
//   • steps inherit the previous step's scene and metrics (null removes; scene.reset starts fresh)
//   • `at: [col,row]` screen-aligned placement, `size` for zones/crowds
//   • links without `pts` are auto-routed along iso axes (`via: "x" | "y" | "straight"`)
//   • string shorthands: tags ["text"], label "A\nB", route "linkId", body "single paragraph"
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { LOOKS, GLYPH_LOOK } from '../../assets/runtime/looks.js';
import { autoLayout } from './layout.mjs';
import { checkGeometry } from './geometry.mjs';
import { loadCustomLooks } from './custom-looks.mjs';
import { loadArt } from './art.mjs';

// Course-level defs merged with a lesson's (or inside's) own, as copies: auto layout writes positions
// into them, and one lesson's layout must not leak into another's.
const ownDefs = (g, own = {}) => ({
  entities: Object.fromEntries(Object.entries({ ...g.entities, ...(own.entities || {}) }).map(([k, v]) => [k, { ...v }])),
  links: Object.fromEntries(Object.entries({ ...g.links, ...(own.links || {}) }).map(([k, v]) => [k, { ...v }])),
});

export const LOOK_NAMES = ['box', ...Object.keys(LOOKS)];

// Load, resolve and geometry-check a course file. Never throws: unreadable files, malformed JSON and
// shapes the resolver did not anticipate come back as errors, so `validate --json` always prints JSON.
export async function checkCourse(file) {
  let src;
  try { src = await loadCourse(file); } catch (e) { return { course: {}, errors: [`course: cannot read ${file}: ${e.message}`], warnings: [] }; }
  if (!isObj(src)) return { course: {}, errors: ['course: must be a JSON object'], warnings: [] };
  try {
    const baseDir = path.dirname(path.resolve(file));
    const custom = await loadCustomLooks(src.looks, baseDir); // the course's own looks, test-drawn here
    const art = loadArt(src.art, baseDir); // the course's SVG artwork, cleaned here and shipped as data
    const r = resolveCourse(src, { baseDir, lookNames: [...LOOK_NAMES, ...Object.keys(custom.looks)], glyphLooks: { ...GLYPH_LOOK, ...custom.glyphs } });
    r.course.art = art.art;
    return { ...r, errors: [...custom.errors, ...art.errors, ...r.errors], warnings: [...art.warnings, ...r.warnings, ...checkGeometry(r.course)], customLooks: custom.sources };
  } catch (e) {
    return { course: {}, errors: [`course: cannot be resolved (${e.message}) — check the shapes in references/schema.md`], warnings: [] };
  }
}

export async function loadCourse(file) {
  const abs = path.resolve(file);
  if (/\.(mjs|js)$/.test(abs)) return (await import(pathToFileURL(abs).href)).default;
  return JSON.parse(fs.readFileSync(abs, 'utf8'));
}

const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
export const fromColRow = (col, row) => [col + row, col - row];
export const ENTITY_TYPES = ['block', 'device', 'db', 'crowd', 'queue', 'zone', 'ghost', 'panel'];
export const PACKET_KINDS = ['req', 'res', 'slow', 'heavy', 'mine', 'write', 'kill', 'msg', 'poison', 'push', 'empty', 'ping', 'retry', 'event'];
export const CHAPTERS = ['setup', 'problem', 'technique', 'solution', 'tradeoff', 'insight', 'recap', 'case',
  'overview', 'component', 'flow', 'data', 'integration', 'failure', 'decision', 'risk', 'proposal',
  'context', 'motivation', 'alternative', 'consequence', 'incident', 'migration', 'milestone', 'learning'];
export const SOURCE_KINDS = ['adr', 'rfc', 'session', 'commit', 'pr', 'issue', 'incident', 'postmortem', 'doc', 'chat', 'meeting', 'metric', 'link'];
export const LINK_STYLES = ['solid', 'dashed', 'off', 'beat', 'cut', 'hot'];

function centerOf(e) {
  if (e.type === 'crowd' || e.type === 'zone') return [(e.x0 + e.x1) / 2, (e.y0 + e.y1) / 2];
  return [e.x, e.y];
}

export function resolveCourse(src, { baseDir = process.cwd(), lookNames = LOOK_NAMES, glyphLooks = GLYPH_LOOK } = {}) {
  const errors = [], warnings = [];
  const artNames = isObj(src.art) ? Object.keys(src.art) : [];
  const err = (p, m) => errors.push(`${p}: ${m}`), warn = (p, m) => warnings.push(`${p}: ${m}`);
  // Blocks the engine would draw as a plain cube: no `look`, and a glyph that implies none (same rule as
  // lookOf in looks.js). `look: "box"` is the explicit opt-out for states and abstract concepts.
  const warnPlain = (P, steps) => {
    const ids = new Set();
    for (const st of steps) for (const [id, e] of Object.entries(st.scene.entities)) if (e.type === 'block' && e.look == null && !e.art && !glyphLooks[e.glyph]) ids.add(id);
    if (ids.size) warn(P, `blocks drawn as a plain cube: ${[...ids].join(', ')} — give each the \`look\` (or \`glyph\`) that says what it is, or \`"look": "box"\` for states and abstract concepts (references/looks.md)`);
  };
  const course = clone(src);
  course.meta ||= {};
  course.meta.id ||= String(course.meta.title || 'course').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const gdefs = { entities: {}, links: {}, ...(course.defs || {}) };
  const story = course.meta.mode === 'story';
  const docs = course.meta.mode === 'docs' || story;
  if (course.meta.mode && !['course', 'docs', 'story'].includes(course.meta.mode)) warn('meta.mode', `unknown mode "${course.meta.mode}" (use "course", "docs" or "story")`);
  const chapters = [...CHAPTERS, ...Object.keys(course.meta.chapters || {})];

  // lessons may be an array or a map
  const lessonList = Array.isArray(course.lessons) ? course.lessons : Object.entries(course.lessons || {}).map(([id, l]) => ({ id, ...l }));
  const lessons = {};
  for (const l of lessonList) { if (!l.id) err('lessons[]', 'lesson without id'); else lessons[l.id] = l; }

  // modules: lessons can be ids or {id,title}
  if (!Array.isArray(course.modules) || !course.modules.length) {
    course.modules = [{ id: 'main', num: '01', title: course.meta.title || 'Lessons', color: 'sand', lessons: Object.keys(lessons) }];
  }
  course.modules.forEach((m, mi) => {
    const MP = `modules[${mi}]`;
    m.id ||= `m${mi + 1}`; m.num ??= String(mi + 1).padStart(2, '0');
    if (m.lessons != null && !Array.isArray(m.lessons)) { err(`${MP}.lessons`, 'must be an array of lesson ids'); m.lessons = []; }
    m.lessons.forEach((x, li) => { // a bare id that matches no lesson is likely a typo; { id, title } declares a "coming soon" entry
      if (typeof x === 'string' ? !x : !isObj(x) || !x.id) err(`${MP}.lessons[${li}]`, 'must be a lesson id or { id, title }');
      else if (typeof x === 'string' && !lessons[x]) warn(`${MP}.lessons[${li}]`, `unknown lesson "${x}" — shown as "coming soon"; write { "id": "${x}", "title": "…" } if that is intended`);
    });
    m.lessons = (m.lessons || []).map((x) => (typeof x === 'string' ? { id: x, title: lessons[x]?.title || x } : isObj(x) ? { title: lessons[x.id]?.title || x.id, ...x } : { id: undefined }));
    m.lessons = m.lessons.filter((x) => x.id);
  });
  const listed = new Set(course.modules.flatMap((m) => m.lessons.map((l) => l.id)));
  for (const id of Object.keys(lessons)) if (!listed.has(id)) warn(`lessons.${id}`, 'not listed in any module — it will not appear in the sidebar');

  // Steps resolution (shared by lessons and by native `inside` drill-downs).
  function resolveSteps(stepList, defs, metricKeys, P, depth = 0) {
    let prevScene = { entities: {}, links: {}, flows: [] }, prevMetrics = Object.fromEntries(metricKeys.map((k) => [k, null]));
        return stepList.map((st, si) => {
        const SP = `${P}.steps[${si}]`;
        if (!isObj(st)) { err(SP, 'must be an object'); return null; }
        const s = { ...st };
        if (typeof s.body === 'string') s.body = [s.body];
        s.body ??= [];
        if (!Array.isArray(s.body) || s.body.some((b) => typeof b !== 'string')) { err(`${SP}.body`, 'must be a string or an array of strings'); s.body = []; }
        if (s.title != null && typeof s.title !== 'string') { err(`${SP}.title`, 'must be a string'); s.title = String(s.title); }
        if (s.short != null && typeof s.short !== 'string') { err(`${SP}.short`, 'must be a string'); s.short = String(s.short); }
        if (!s.title) err(SP, 'missing title');
        if (!s.short) warn(SP, 'missing `short` (timeline label) — using title');
        s.short ||= String(s.title || '').replace(/<[^>]+>/g, '').slice(0, 14);
        if (s.short.length > 14) warn(SP, `short "${s.short}" is ${s.short.length} chars — keep ≤ 14 so the timeline stays readable`);
        if (s.chapter && !chapters.includes(s.chapter)) warn(SP, `unknown chapter "${s.chapter}" (use ${chapters.join(', ')} or declare it in meta.chapters)`);
        const words = s.body.join(' ').replace(/<[^>]+>/g, '').split(/\s+/).filter(Boolean).length;
        if (words > 90) warn(SP, `body has ${words} words — aim for ≤ 70 (two short paragraphs)`);
        if (s.callout && !['insight', 'tip', 'warn', 'next'].includes(s.callout.kind || 'insight')) warn(SP, `callout.kind "${s.callout.kind}" unknown`);
        if (s.sources) s.sources = s.sources.map((x) => (typeof x === 'string' ? { label: x } : x));
        for (const [k, x] of (s.sources || []).entries()) if (x.kind && !SOURCE_KINDS.includes(x.kind)) warn(`${SP}.sources[${k}]`, `unknown kind "${x.kind}" (use ${SOURCE_KINDS.join(', ')})`);
        if (s.decision) {
          if (!s.decision.decision) err(`${SP}.decision`, 'needs `decision` (what was decided)');
          if (!s.decision.context) warn(`${SP}.decision`, 'no `context` — say what motivated it');
          if (typeof s.decision.alternatives === 'string') s.decision.alternatives = [s.decision.alternatives];
        }
        if (story && depth === 0 && (s.decision || ['decision', 'motivation', 'incident'].includes(s.chapter)) && !(s.sources || []).length)
          warn(SP, 'story step without `sources` — cite where this comes from (ADR, RFC, PR, session…) or say in the text that it is inferred');
        if (story && depth === 0 && !s.date) warn(SP, 'story step without `date` (shown under the timeline label)');

        // metrics inherit
        const m = { ...prevMetrics, ...(s.metrics || {}) };
        for (const k of Object.keys(s.metrics || {})) if (!metricKeys.includes(k)) warn(`${SP}.metrics.${k}`, 'not listed in lesson.metrics — it will not be shown');
        s.metrics = m; prevMetrics = m;

        // scene inherit
        const raw = isObj(s.scene) ? s.scene : {};
        if (s.scene != null && !isObj(s.scene)) err(`${SP}.scene`, 'must be an object');
        for (const k of ['entities', 'links']) if (raw[k] != null && !isObj(raw[k])) { err(`${SP}.scene.${k}`, 'must be an object keyed by id'); raw[k] = {}; }
        if (raw.flows != null && !Array.isArray(raw.flows)) { err(`${SP}.scene.flows`, 'must be an array'); raw.flows = []; }
        const base = raw.reset || si === 0 ? { entities: {}, links: {}, flows: [] } : clone(prevScene);
        const ents = { ...base.entities };
        for (const [id, v] of Object.entries(raw.entities || {})) {
          const EP = `${SP}.scene.entities.${id}`;
          if (v === null) { delete ents[id]; continue; }
          if (typeof v !== 'string' && !isObj(v)) { err(EP, 'must be a def name, an object or null'); continue; }
          let e;
          if (typeof v === 'string') { if (!defs.entities[v]) { err(EP, `unknown entity def "${v}"`); continue; } e = clone(defs.entities[v]); }
          else if (v.use) { if (!defs.entities[v.use]) { err(EP, `unknown entity def "${v.use}"`); continue; } const { use, ...rest } = v; e = { ...clone(defs.entities[use]), ...rest }; }
          else if (ents[id] && (v.patch || !v.type)) { const { patch, ...rest } = v; e = { ...ents[id], ...rest }; } // patch: tweak the inherited entity
          else e = clone(v);
          if (!e.type) e.type = 'block';
          if (!ENTITY_TYPES.includes(e.type)) { err(EP, `unknown type "${e.type}" (use ${ENTITY_TYPES.join(', ')})`); continue; }
          if (Array.isArray(e.at)) { const [x, y] = fromColRow(e.at[0], e.at[1]); e.x = x; e.y = y; delete e.at; }
          if ((e.type === 'zone' || e.type === 'crowd') && e.x0 === undefined) {
            if (e.x === undefined || !e.size) { err(EP, `${e.type} needs x0,x1,y0,y1 or at/x,y + size:[d,w]`); continue; }
            const [d, w] = e.size; e.x0 = e.x - d / 2; e.x1 = e.x + d / 2; e.y0 = e.y - w / 2; e.y1 = e.y + w / 2; delete e.size; delete e.x; delete e.y;
          }
          if (e.type !== 'panel' && e.type !== 'zone' && e.type !== 'crowd' && (typeof e.x !== 'number' || typeof e.y !== 'number')) { err(EP, 'needs numeric x,y (or at:[col,row])'); continue; }
          if (e.look != null) {
            if (e.type !== 'block' && e.type !== 'db') { warn(EP, `look is only used on block and db (ignored on ${e.type})`); delete e.look; }
            else if (!lookNames.includes(e.look)) { err(EP, `unknown look "${e.look}" (use ${lookNames.join(', ')}, or write your own: references/looks.md)`); continue; }
          }
          if (e.art != null) { // artwork painted on the block's front face (scripts/lib/art.mjs)
            if (e.type !== 'block') { warn(EP, `art is only drawn on blocks (ignored on ${e.type})`); delete e.art; }
            else if (!artNames.includes(e.art)) { err(EP, `unknown art "${e.art}" — declare it in the course's "art": { "${e.art}": "./art/${e.art}.svg" }`); delete e.art; }
            else if (e.look != null && e.look !== 'box') warn(EP, `art is drawn on plain blocks only — the look "${e.look}" draws its own object; drop \`look\` to show the art`);
          }
          if (e.type === 'block' && typeof e.label === 'string') e.label = e.label.split('\n');
          // text is drawn on the block face: keep it inside. Looks and art move the name to a plate below, which fits it
          const plate = e.art || [e.look ?? glyphLooks[e.glyph]].some((n) => n && n !== 'box' && lookNames.includes(n)); // as lookOf in looks.js
          if (e.type === 'block' && !plate) {
            const size = Math.min(e.s ?? 4, e.d ?? e.s ?? 4, e.w ?? e.s ?? 4), maxL = Math.floor(size * 3.3), maxS = Math.floor(size * 4.2);
            for (const line of e.label || []) if (String(line).length > maxL) warn(EP, `label line "${line}" is ${String(line).length} chars; a block of size ${size} fits ~${maxL} — shorten, split in 2 lines, or raise s`);
            if (e.sub && String(e.sub).length > maxS) warn(EP, `sub "${e.sub}" is ${String(e.sub).length} chars; fits ~${maxS} on this block`);
          }
          if (e.tags) e.tags = e.tags.map((t) => (typeof t === 'string' ? { text: t } : t));
          if (e.type === 'panel') { e.lines ||= []; e.bars ||= []; if (!e.title) warn(EP, 'panel without title'); }
          if (e.inside != null) {
            if (e.type === 'panel' || e.type === 'zone' || e.type === 'queue') { warn(EP, `inside is ignored on ${e.type}`); delete e.inside; }
            else if (typeof e.inside === 'string') { if (!useInside(e.inside, `${EP}.inside`, depth)) delete e.inside; }
            else e.inside = registerInside(e.inside, `${EP}.inside`, depth, e);
          }
          ents[id] = e;
        }
        const panels = Object.entries(ents).filter(([, e]) => e.type === 'panel');
        if (panels.length > 1) warn(SP, `${panels.length} panels in one scene — only one card is docked; keep one`);

        const links = { ...base.links };
        for (const [id, v] of Object.entries(raw.links || {})) {
          const LP = `${SP}.scene.links.${id}`;
          if (v === null) { delete links[id]; continue; }
          if (typeof v !== 'string' && !isObj(v)) { err(LP, 'must be a def name, an object or null'); continue; }
          let l;
          if (typeof v === 'string') { if (!defs.links[v]) { err(LP, `unknown link def "${v}"`); continue; } l = clone(defs.links[v]); }
          else if (v.use) { if (!defs.links[v.use]) { err(LP, `unknown link def "${v.use}"`); continue; } const { use, ...rest } = v; l = { ...clone(defs.links[use]), ...rest }; }
          else if (links[id] && (v.patch || !v.from)) { const { patch, ...rest } = v; l = { ...links[id], ...rest }; if (rest.to || rest.via) delete l.pts; }
          else l = clone(v);
          links[id] = l;
        }
        // validate & auto-route links against the final entity set
        for (const [id, l] of Object.entries(links)) {
          const LP = `${SP}.scene.links.${id}`;
          if (!l.from || !ents[l.from]) { err(LP, `from "${l.from}" is not an entity in this step`); delete links[id]; continue; }
          if (l.to && !ents[l.to]) { err(LP, `to "${l.to}" is not an entity in this step`); delete links[id]; continue; }
          if (ents[l.from].type === 'panel' || (l.to && ents[l.to].type === 'panel')) { err(LP, 'links cannot attach to a panel'); delete links[id]; continue; }
          l.heads ||= 'end';
          if (l.style && !LINK_STYLES.includes(l.style)) warn(LP, `unknown style "${l.style}"`);
          if (!l.pts) {
            if (!l.to) { err(LP, 'needs `to` or explicit `pts`'); delete links[id]; continue; }
            const a = centerOf(ents[l.from]), b = centerOf(ents[l.to]), via = l.via || 'x';
            const aligned = Math.abs(a[0] - b[0]) < 1e-6 || Math.abs(a[1] - b[1]) < 1e-6;
            l.pts = via === 'straight' || aligned ? [l.from, l.to] : via === 'y' ? [l.from, [l.from, l.to], l.to] : [l.from, [l.to, l.from], l.to];
          }
          delete l.via;
          if (l.label && String(l.label).length > 30) warn(LP, `label is ${String(l.label).length} chars — keep ≤ 28 or use "\\n"`);
        }

        let flows = raw.flows !== undefined ? clone(raw.flows) : base.flows;
        flows = (flows || []).map((f, fi) => {
          const FP = `${SP}.scene.flows[${fi}]`;
          if (!isObj(f)) { err(FP, 'must be an object'); return null; }
          if (typeof f.route === 'string') f.route = [f.route];
          if (f.route != null && !Array.isArray(f.route)) { err(`${FP}.route`, 'must be a link id or an array of link ids'); return null; }
          if (f.routes != null && !Array.isArray(f.routes)) { err(`${FP}.routes`, 'must be an array of { path, weight }'); return null; }
          const bad = (f.routes || []).findIndex((r) => !isObj(r) || !(typeof r.path === 'string' || Array.isArray(r.path)));
          if (bad >= 0) { err(`${FP}.routes[${bad}].path`, 'must be a link id or an array of link ids'); return null; }
          const paths = f.routes ? f.routes.map((r) => (typeof r.path === 'string' ? (r.path = [r.path]) : r.path)) : [f.route || []];
          for (const p of paths) for (const seg of p) for (const lid2 of [].concat(seg)) if (!links[lid2]) err(FP, `route uses link "${lid2}" which does not exist in this step`);
          if (f.kind && !PACKET_KINDS.includes(f.kind)) warn(FP, `unknown packet kind "${f.kind}"`);
          return f;
        }).filter(Boolean);

        const scene = { entities: ents, links, flows };
        s.scene = scene; prevScene = scene;
        return s;
      }).filter(Boolean);
  }

  // `inside`: what you see when clicking an entity. Native sub-diagram (steps/scene) or an embedded figure (html/svg file,
  // e.g. built with the anatomy skill). Registered once in course.insides; entities keep only the key.
  const authoredInsides = course.insides || {};
  const insides = {}, insideByContent = new Map();
  function resolveInside(obj, IP, depth) {
    if (depth > 2) { err(IP, 'inside nested more than 2 levels'); return null; }
    if (!isObj(obj)) { err(IP, 'must be an object (or the key of course.insides)'); return null; }
    const out = { title: obj.title || '', summary: obj.summary || '' };
    const read = (f, key) => {
      const abs = path.resolve(baseDir, f);
      if (!fs.existsSync(abs)) { err(`${IP}.${key}`, `file not found: ${f} (paths are relative to the course file)`); return null; }
      return fs.readFileSync(abs, 'utf8');
    };
    if ([obj.html, obj.svg, obj.steps || obj.scene].filter(Boolean).length > 1) warn(IP, 'use only one of html, svg, steps/scene (html wins, then svg)');
    if (obj.html) { out.kind = 'html'; out.html = read(obj.html, 'html'); if (obj.htmlDark) out.htmlDark = read(obj.htmlDark, 'htmlDark'); out.height = obj.height || null; if (out.html == null) return null; }
    else if (obj.svg) { out.kind = 'svg'; out.svg = read(obj.svg, 'svg'); if (out.svg == null) return null; }
    else if (obj.steps || obj.scene) {
      if (obj.steps && (!Array.isArray(obj.steps) || !obj.steps.length)) { err(IP, 'needs at least one step (steps must be a non-empty array)'); return null; }
      out.kind = 'scene';
      const idefs = ownDefs(gdefs, obj.defs);
      const raw = obj.steps || [{ title: obj.title || '', short: '1', scene: obj.scene, body: obj.body || [] }];
      autoLayout(idefs.entities, raw, idefs.links);
      out.metrics = obj.metrics || [];
      out.legend = obj.legend || null;
      out.steps = resolveSteps(raw, idefs, out.metrics, IP, depth + 1);
      warnPlain(IP, out.steps);
      if (raw.length > 8) warn(IP, `${raw.length} steps inside — keep a drill-down short (≤ 6)`);
    } else { err(IP, 'needs one of: steps, scene, html, svg'); return null; }
    return out;
  }
  function useInside(key, IP, depth) {
    if (insides[key]) return true;
    if (!authoredInsides[key]) { err(IP, `unknown inside "${key}" (define it in course.insides)`); return false; }
    const r = resolveInside(authoredInsides[key], `insides.${key}`, depth);
    if (r) insides[key] = r;
    return !!r;
  }
  function registerInside(obj, IP, depth, e) {
    const sig = JSON.stringify(obj);
    if (insideByContent.has(sig)) return insideByContent.get(sig);
    const base = String(obj.id || (Array.isArray(e.label) ? e.label.join('-') : e.label) || 'inside').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'inside';
    let key = base, n = 2; while (insides[key] || authoredInsides[key]) key = `${base}-${n++}`;
    insideByContent.set(sig, key);
    const r = resolveInside(obj, IP, depth);
    if (r) insides[key] = r;
    return r ? key : undefined;
  }

  const out = {};
  for (const [lid, L] of Object.entries(lessons)) {
    const P = `lessons.${lid}`;
    const defs = ownDefs(gdefs, L.defs);
    if (!L.title) err(P, 'missing title');
    if (!Array.isArray(L.steps) || !L.steps.length) { err(P, 'needs at least one step'); continue; }
    autoLayout(defs.entities, L.steps, defs.links); // entities without x/y are placed from the links
    if (L.steps.length < 4 && !docs) warn(P, `only ${L.steps.length} steps — lessons read best with 6–12`);
    if (L.steps.length > 14) warn(P, `${L.steps.length} steps — consider splitting the lesson (max ~12)`);
    const metricKeys = L.metrics || [];
    const steps = resolveSteps(L.steps, defs, metricKeys, P);
    if (!steps.length) continue;
    warnPlain(P, steps);
    (L.goals || []).forEach((g, gi) => { if (g.step >= steps.length || g.step < 0) err(`${P}.goals[${gi}]`, `step ${g.step} out of range (0-based, < ${steps.length})`); });
    if (story) { /* chronological: any opening works */ }
    else if (docs) {
      if (steps[0].chapter && steps[0].chapter !== 'overview') warn(`${P}.steps[0]`, 'architecture tours read best when step 1 is an "overview" of the whole view');
    } else {
      if (steps[0].chapter && !['problem', 'setup', 'case'].includes(steps[0].chapter)) warn(`${P}.steps[0]`, 'lessons land best when step 1 states a problem (chapter "problem" or "setup")');
      if (steps.at(-1).chapter && steps.at(-1).chapter !== 'recap') warn(`${P}.steps[${steps.length - 1}]`, 'consider ending with a "recap" step');
    }
    if (docs) { // architecture tours & stories: readers click every box, so every main component should open
      const bare = new Set();
      for (const st of steps) for (const [id, e] of Object.entries(st.scene.entities)) if (['block', 'db', 'device'].includes(e.type) && !e.inside && !e.dead) bare.add(id);
      if (bare.size) warn(P, `components without \`inside\`: ${[...bare].join(', ')} — in docs/story mode give every main component a drill-down (references/inside.md)`);
    }
    const { defs: _d, ...rest } = L;
    out[lid] = { ...rest, metrics: metricKeys, steps };
  }
  course.lessons = out;
  course.insides = insides;
  delete course.defs;
  delete course.looks; // custom look files are inlined by the build, not shipped as data
  if (!Object.keys(out).length) err('lessons', 'no playable lessons');
  return { course, errors, warnings };
}
