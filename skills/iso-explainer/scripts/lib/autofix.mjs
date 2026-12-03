// Fix ladders for make.mjs. A finding (from validate: lib/findings.mjs, or from the snapshot audit:
// report.json issues) names a code, a lesson or inside, and entity/link ids. Here each fixable code has
// an ordered list of rungs; make.mjs tries rung 0, re-checks, and climbs while the finding persists.
// Rungs only touch presentation (position, pills side, label position, label wrapping, module listing)
// — never the author's content (text, entities, links, steps): a long `short` or body goes back to the author.
const ANCHORED = new Set(['queue', 'zone', 'crowd', 'panel']); // own geometry: the layout cannot place them
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);

const lessonsOf = (src) => (Array.isArray(src.lessons) ? src.lessons : Object.entries(src.lessons || {}).map(([id, l]) => (l.id ? l : Object.assign(l, { id }))));
const lessonById = (src, id) => (Array.isArray(src.lessons) ? src.lessons.find((l) => l.id === id) : src.lessons?.[id]);

// Every authored object that defines entity (or link) `id` for a lesson or an inside: course defs,
// lesson defs, and objects written inline in step scenes. String references point at defs, so the
// defs objects are the ones to edit.
function sources(src, scope, kind, id) {
  const out = [];
  const add = (o) => { if (isObj(o) && !out.includes(o)) out.push(o); };
  const scan = (holder) => {
    if (!isObj(holder)) return;
    add(holder.defs?.[kind]?.[id]);
    add(holder.scene?.[kind]?.[id]); // an inside with a single scene and no steps
    for (const st of holder.steps || []) add(st?.scene?.[kind]?.[id]);
  };
  add(src.defs?.[kind]?.[id]);
  if (scope.inside) scan(src.insides?.[scope.inside]);
  else if (scope.lesson) scan(lessonById(src, scope.lesson));
  else { for (const l of lessonsOf(src)) scan(l); for (const ins of Object.values(src.insides || {})) scan(ins); }
  return out;
}
const ents = (src, scope, ids) => ids.flatMap((id) => sources(src, scope, 'entities', id));
const links = (src, scope, ids) => ids.flatMap((id) => sources(src, scope, 'links', id));

// The automatic layout only places an inline step entity that declares `type` (without it the object
// reads as a patch of an inherited one): where an entity is born inline, make its type explicit.
function ensureType(src, scope, id) {
  if (src.defs?.entities?.[id]) return;
  const holders = scope.inside ? [src.insides?.[scope.inside]] : scope.lesson ? [lessonById(src, scope.lesson)] : [...lessonsOf(src), ...Object.values(src.insides || {})];
  for (const h of holders) {
    if (!isObj(h) || h.defs?.entities?.[id]) continue;
    const first = (h.steps || []).map((st) => st?.scene?.entities?.[id]).find((v) => v != null);
    if (isObj(first) && !first.use && !first.type) first.type = 'block';
  }
}

// Each rung mutates `src` and returns a short description, or null when it could not apply.
const dropXY = (src, scope, ids) => {
  const objs = ents(src, scope, ids).filter((e) => !ANCHORED.has(e.type) && (e.x != null || e.at));
  for (const e of objs) { delete e.x; delete e.y; delete e.at; }
  if (objs.length) ids.forEach((id) => ensureType(src, scope, id));
  return objs.length ? `removed x/y from ${ids.join(', ')} (automatic layout)` : null;
};
const pillsBelow = (src, scope, ids) => {
  const objs = ents(src, scope, ids.slice(0, 1)).filter((e) => e.pills !== 'below');
  for (const e of objs) e.pills = 'below';
  return objs.length ? `"pills": "below" on ${ids[0]}` : null;
};
const shrink = (src, scope, ids) => {
  const objs = ents(src, scope, ids).filter((e) => (e.type ?? 'block') === 'block' && (e.s ?? 4) > 3);
  for (const e of objs) e.s = Math.max(3, (e.s ?? 4) - 0.5);
  return objs.length ? `s −0.5 on ${ids.join(', ')}` : null;
};
const labelAt = (v) => (src, scope, ids, t) => {
  if (t?.short) return null; // the line is shorter than the label: no position along it can help
  const objs = links(src, scope, ids).filter((l) => l.labelAt !== v);
  for (const l of objs) l.labelAt = v;
  return objs.length ? `labelAt ${v} on link ${ids.join(', ')}` : null;
};
// Every authored entity object of one lesson or inside (course-level defs are shared: left alone).
function scopeEntities(src, scope) {
  const out = [];
  const add = (o) => { if (isObj(o)) for (const v of Object.values(o)) if (isObj(v) && !out.includes(v)) out.push(v); };
  const h = scope.inside ? src.insides?.[scope.inside] : scope.lesson ? lessonById(src, scope.lesson) : null;
  if (!isObj(h)) return out;
  add(h.defs?.entities); add(h.scene?.entities);
  for (const st of h.steps || []) add(st?.scene?.entities);
  return out;
}
const isNum = (v) => typeof v === 'number';
// Opens a gap: every pinned entity at or beyond `cut` along `axis` (in direction `dir`) moves by `delta`;
// zones beyond move, zones across the cut stretch. Returns how many objects moved.
function shift(src, scope, axis, cut, delta, dir = Math.sign(delta)) {
  const beyond = (v) => (dir > 0 ? v >= cut : v <= cut), [lo, hi] = axis === 'x' ? ['x0', 'x1'] : ['y0', 'y1'];
  const near = dir > 0 ? lo : hi, far = dir > 0 ? hi : lo;
  let n = 0;
  for (const e of scopeEntities(src, scope)) {
    if (isNum(e[axis]) && beyond(e[axis])) { e[axis] += delta; n++; }
    if (isNum(e[lo]) && isNum(e[hi])) {
      if (beyond(e[near])) { e[lo] += delta; e[hi] += delta; n++; } else if (beyond(e[far])) { e[far] += delta; n++; }
    }
  }
  return n;
}
const pinned = (src, scope, id) => sources(src, scope, 'entities', id).find((e) => isNum(e.x) && isNum(e.y));
// Both ends written by the author: keep their layout and make room instead of dropping it.
const spread = (by) => (src, scope, ids, t) => {
  const l = links(src, scope, ids).find((x) => x.from && x.to);
  const a = l && pinned(src, scope, l.from), b = l && pinned(src, scope, l.to);
  if (!a || !b) return null;
  const dx = b.x - a.x, dy = b.y - a.y;
  if (!dx && !dy) return null;
  const axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y', delta = by * Math.sign(axis === 'x' ? dx : dy), cut = b[axis];
  if (!shift(src, scope, axis, cut, delta)) return null;
  t?.state?.shifts.push({ axis, cut, delta });
  return `moved ${l.to} and what lies beyond it ${by} units along ${axis} (room for the label)`;
};
const dropLinkEnds = (src, scope, ids) => {
  const ends = [...new Set(links(src, scope, ids).flatMap((l) => [l.from, l.to]).filter(Boolean))];
  return ends.length ? dropXY(src, scope, ends) : null;
};

// Wraps a label line that is too long into two lines at the space nearest the middle.
const splitLabel = (src, scope, ids) => {
  let n = 0;
  for (const e of ents(src, scope, ids)) {
    const lines = Array.isArray(e.label) ? e.label : typeof e.label === 'string' ? e.label.split('\n') : [];
    if (lines.length !== 1) continue;
    const t = lines[0], mid = t.length / 2;
    const cut = [...t.matchAll(/ /g)].map((m) => m.index).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid))[0];
    if (cut == null) continue;
    e.label = [t.slice(0, cut), t.slice(cut + 1)]; n++;
  }
  return n ? `label of ${ids.join(', ')} split in two lines` : null;
};

// Step object behind a finding path like lessons.<id>.steps[3].
const STEP = /^(?:lessons\.([^.]+)|insides\.([^.]+))\.steps\[(\d+)\]$/;
const stepOf = (src, path) => {
  const m = STEP.exec(path);
  if (!m) return null;
  const holder = m[1] ? lessonById(src, m[1]) : src.insides?.[m[2]];
  return holder?.steps?.[+m[3]] || null;
};
const listLesson = (src, scope, ids, f) => {
  const id = f.path.replace(/^lessons\./, '');
  const mods = src.modules;
  if (!Array.isArray(mods) || !mods.length) return null;
  const last = mods.at(-1);
  last.lessons = [...(last.lessons || []), id];
  return `listed lesson ${id} in module ${last.id || mods.length}`;
};
const recapLast = (src, scope, ids, f) => {
  const st = stepOf(src, f.path);
  if (!st || st.chapter === 'recap' || !Object.values(st.scene?.entities || {}).some((e) => isObj(e) && e.type === 'panel')) return null;
  st.chapter = 'recap';
  return 'last step (has a panel) → chapter "recap"';
};

export const LADDERS = {
  overlap: [dropXY, pillsBelow, shrink],
  'label-gap': [labelAt(0.35), labelAt(0.65), spread(4), spread(4), dropLinkEnds],
  'label-long': [splitLabel],
  'lesson-unlisted': [listLesson],
  'chapter-last': [recapLast],
  // snapshot audit codes; link labels are told apart by `links` on the issue
  covers: [pillsBelow, dropXY, shrink],
  'covers-link': [labelAt(0.35), labelAt(0.65), labelAt(0.25), labelAt(0.75), spread(4), spread(4), dropLinkEnds],
  hud: [pillsBelow, dropXY],
  clipped: [pillsBelow, dropXY],
};

// Normalizes a validate finding or a snapshot issue into { key, code, scope, ids, path }.
export function fixTarget(x) {
  if (x.kind) { // audit issue (snapshot.mjs or the static audit): a link label involved → move the label; else the entity's pills/position
    const links = x.links || [];
    const code = x.code === 'blocked' ? 'blocked' : links.length && x.code !== 'clipped' ? 'covers-link' : x.code === 'overlap' ? 'covers' : x.code;
    const ids = code === 'covers-link' ? links : x.ids || [];
    const scope = x.inside ? { inside: x.inside } : { lesson: x.lesson };
    return { key: `${code}|${x.inside || x.lesson}|${[...ids].sort().join(',')}`, code, scope, ids, path: '' };
  }
  const m = /^lessons\.([^.[]+)|^insides\.([^.[]+)/.exec(x.path) || [];
  const scope = m[2] ? { inside: m[2] } : m[1] ? { lesson: m[1] } : {};
  const gap = /~(\d+) px of line; ~(\d+) px label/.exec(x.msg || '');
  return { short: !!gap && +gap[1] < +gap[2], key: `${x.code}|${x.path.replace(/\.steps\[\d+\].*/, '')}|${[...x.ids].sort().join(',')}`, code: x.code, scope, ids: x.ids, path: x.path };
}

export const fixable = (t) => !!LADDERS[t.code] && (t.ids.length > 0 || ['lesson-unlisted', 'chapter-last'].includes(t.code));

// Applies the next rung for target t, starting at rung `from`. Returns { rung, did } or null when the
// ladder is exhausted (no rung applied).
export function applyRung(src, t, from = 0) {
  const ladder = LADDERS[t.code] || [];
  for (let r = from; r < ladder.length; r++) {
    const did = ladder[r](src, t.scope, t.ids, t);
    if (did) return { rung: r, did };
  }
  return null;
}

// A target whose ladder ran out leaves the course as it found it: the presentation fields of what it
// touched are put back and the gaps it opened are closed again (a failed rung is not a fix).
const LINK_CODES = new Set(['label-gap', 'covers-link']);
const FIELDS = ['x', 'y', 'at', 'pills', 's', 'label', 'labelAt'];
const pick = (o) => Object.fromEntries(FIELDS.map((f) => [f, o[f]]));
export function capture(src, t) {
  const isLink = LINK_CODES.has(t.code);
  const ends = isLink ? [...new Set(links(src, t.scope, t.ids).flatMap((l) => [l.from, l.to]).filter(Boolean))] : t.ids;
  return {
    entities: ends.map((id) => [id, sources(src, t.scope, 'entities', id).map(pick)]),
    links: isLink ? t.ids.map((id) => [id, sources(src, t.scope, 'links', id).map(pick)]) : [],
  };
}
export function restore(src, t, state) {
  for (const s of [...state.shifts].reverse()) shift(src, t.scope, s.axis, s.cut + s.delta, -s.delta, Math.sign(s.delta));
  state.shifts = [];
  for (const kind of ['entities', 'links']) for (const [id, vals] of state.snap[kind]) {
    sources(src, t.scope, kind, id).forEach((o, i) => {
      const v = vals[i];
      if (v) for (const f of FIELDS) if (v[f] === undefined) delete o[f]; else o[f] = v[f];
    });
  }
}
