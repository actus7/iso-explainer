// Automatic layout: entities written without x/y are placed by the engine, so an author (human or
// model) only declares what exists and what talks to what. The result is a layered flow that reads
// left → right on screen: one column per rank (longest path through the links), parallel entities
// stacked in the column, spacing sized for the object, its name plate and link labels.
//
// Isometric screen axes: +x and +y together move right on screen (Δx = Δy), +x against +y moves down
// (Δx = −Δy). So a rank step is (R, R) and a slot step inside a rank is (S, −S).

const PLACED = (e) => typeof e.x === 'number' || Array.isArray(e.at) || e.x0 !== undefined;
const SKIP = new Set(['panel', 'zone', 'crowd', 'queue']); // anchored or area entities keep their own geometry
const MAX_COLS = 6; // columns per band before a long flow wraps
const sizeOf = (e) => Math.max(e.s ?? 4, e.d ?? 0, e.w ?? 0, e.r ? e.r * 2 : 0, e.type === 'device' ? 6 : 0);

/**
 * Assigns x/y to entities without a position. Mutates the given entity objects.
 * @param {Record<string, object>} entities  defs.entities (already copied for this lesson)
 * @param {object[]} steps                   authored steps (inline scene entities are positioned too)
 * @param {Record<string, object>} links     defs.links
 * @returns {string[]} ids that were placed
 */
export function autoLayout(entities, steps = [], links = {}) {
  const nodes = new Map(); // id -> [objects that must receive the position]
  const want = (id, obj) => {
    if (!obj || typeof obj !== 'object' || SKIP.has(obj.type) || PLACED(obj)) return;
    if (!nodes.has(id)) nodes.set(id, []);
    nodes.get(id).push(obj);
  };
  for (const [id, e] of Object.entries(entities)) want(id, e);
  const edges = [];
  const addLink = (l) => { if (l && typeof l === 'object' && l.from && l.to) edges.push([l.from, l.to, l]); };
  Object.values(links).forEach(addLink);
  for (const s of steps) {
    for (const [id, v] of Object.entries(s?.scene?.entities || {})) if (v && typeof v === 'object' && !v.use && v.type && !entities[id]) want(id, v);
    Object.values(s?.scene?.links || {}).forEach(addLink);
  }
  if (!nodes.size) return [];

  // ranks: breadth-first distance from where the flow starts. Flows are often cycles (the request
  // goes out and the answer comes back), so the shortest distance keeps the outbound story in order and
  // turns the way back into return links, instead of stretching one long chain.
  const ids = [...nodes.keys()], out = new Map(ids.map((id) => [id, []]));
  for (const [a, b] of edges) if (nodes.has(a) && nodes.has(b) && a !== b && !out.get(a).includes(b)) out.get(a).push(b);
  const rank = new Map();
  const bfs = (start) => {
    const q = [start]; rank.set(start, rank.get(start) ?? 0);
    while (q.length) { const id = q.shift(); for (const n of out.get(id)) if (!rank.has(n) && !leafOf.has(n)) { rank.set(n, rank.get(id) + 1); q.push(n); } }
  };
  // leaves (a database, a key service, a feeder that talks to one component only) hang beside their
  // component, in its column, instead of taking a column of their own
  const nbrs = new Map(ids.map((id) => [id, new Set()]));
  for (const [a, b] of edges) if (nodes.has(a) && nodes.has(b) && a !== b) { nbrs.get(a).add(b); nbrs.get(b).add(a); }
  const leafOf = new Map();
  for (const id of ids) { const [p] = nbrs.get(id); if (nbrs.get(id).size === 1 && nbrs.get(p).size >= 3) leafOf.set(id, p); } // only beside a hub: chain ends stay in the chain
  // a feeder that is the only way into its component starts the flow (the client in front of the edge):
  // it opens the first column instead of hanging beside what it feeds
  const into = (id, but) => edges.some(([a, b]) => b === id && a !== but && a !== id && nodes.has(a));
  for (const [leaf, p] of [...leafOf]) if (!into(leaf, p) && !into(p, leaf)) leafOf.delete(leaf);
  // a component with many leaves is a fan (one worker per bolt, one replica per zone): keep those as a column
  const leafCount = new Map(); for (const p of leafOf.values()) leafCount.set(p, (leafCount.get(p) || 0) + 1);
  for (const [leaf, p] of [...leafOf]) if (leafCount.get(p) > 2) leafOf.delete(leaf);
  // the flow goes on: when every way out of a component ends in a leaf, the first of them (in link
  // order: worker → partner before worker → DLQ) takes the next column instead of hanging below
  for (const p of new Set(leafOf.values())) {
    const outs = edges.filter(([a, b]) => a === p && b !== p && nodes.has(b));
    if (outs.length && outs.every(([, b]) => leafOf.has(b))) leafOf.delete(outs[0][1]);
  }
  const core = ids.filter((id) => !leafOf.has(id));
  const roots = core.filter((id) => !edges.some(([a, b]) => b === id && core.includes(a) && a !== id));
  for (const id of roots.length ? roots : [core[0]]) bfs(id);
  for (const id of core) if (!rank.has(id)) bfs(id);
  for (const [leaf, p] of leafOf) rank.set(leaf, rank.get(p));
  // ranks may have gaps once leaves are pulled in: compact them
  const used = [...new Set(core.map((id) => rank.get(id)))].sort((a, b) => a - b), remap = new Map(used.map((r, i) => [r, i]));
  for (const id of ids) rank.set(id, remap.get(rank.get(id)) ?? 0);

  // columns, ordered by first appearance, then two barycenter sweeps to untangle the links
  const cols = [];
  for (const id of core) (cols[rank.get(id)] ||= []).push(id);
  const preds = new Map(ids.map((id) => [id, []]));
  for (const [a, b] of edges) if (preds.has(b) && nodes.has(a) && a !== b) preds.get(b).push(a);
  for (let pass = 0; pass < 2; pass++) {
    for (let c = 1; c < cols.length; c++) {
      if (!cols[c]) continue;
      const pos = new Map(); (cols[c - 1] || []).forEach((id, i) => pos.set(id, i));
      const bary = (id) => { const p = preds.get(id).filter((x) => pos.has(x)); return p.length ? p.reduce((s, x) => s + pos.get(x), 0) / p.length : Infinity; };
      // what carries the flow on to a later column takes the main row; dead ends hang below it
      const on = (id) => (edges.some(([a, b]) => a === id && (rank.get(b) ?? -1) > c) ? 0 : 1);
      cols[c] = [...cols[c]].sort((a, b) => on(a) - on(b) || bary(a) - bary(b));
    }
  }
  for (const [leaf, p] of leafOf) { const col = cols[rank.get(p)]; col.splice(col.indexOf(p) + 1, 0, leaf); }

  // spacing from the largest object: column step leaves room for a link label between objects;
  // slot step leaves room for the object height, its name plate and pills
  const big = Math.max(...ids.map((id) => sizeOf(nodes.get(id)[0])));
  // A column step is 28·R px on screen and the objects take 28·big of it: the rest must hold the longest
  // label written on a link between columns (pill ≈ 5.8 px per char + 22, as geometry.mjs measures it).
  const across = edges.filter(([a, b, l]) => l.label && nodes.has(a) && nodes.has(b) && rank.get(a) !== rank.get(b));
  const labelPx = Math.max(0, ...across.map(([, , l]) => Math.max(...String(l.label).split('\n').map((t) => t.length)) * 5.8 + 22));
  const R = big + Math.max(3.5, (labelPx + 16) / 28), S = big + 5.5; // ≈ 210 px between columns, 133 px between rows for s = 4
  // Long flows wrap into bands of ≤ MAX_COLS columns, laid out as a serpentine: the next band runs
  // back right → left just below, so the link that crosses bands is short and vertical, and the
  // whole picture stays close to the stage's proportions instead of one thin, tiny row.
  // Columns per band: pick the wrap that gives the largest zoom on a 16:10 stage (screen px:
  // a column step is 28·R wide, a row step 14·S tall).
  // a leaf whose link carries a label gets half a slot more: one slot leaves no line for the label
  const labeled = new Set(edges.filter(([a, b, l]) => l.label && (leafOf.get(a) === b || leafOf.get(b) === a)).map(([a, b]) => (leafOf.has(a) ? a : b)));
  const extra = (col) => (col || []).filter((id) => labeled.has(id)).length * 0.5;
  const n = cols.length;
  const slotsOf = (per) => Array.from({ length: Math.ceil(n / per) }, (_, b) => Math.max(1, ...cols.slice(b * per, b * per + per).map((c) => (c?.length || 0) + extra(c))));
  const zoomOf = (per) => { const sl = slotsOf(per); const w = (per - 1) * 28 * R + 180, h = (sl.reduce((a, v) => a + v, 0) + 0.6 * (sl.length - 1) - 1) * 14 * S + 200; return Math.min(1440 / w, 900 / h); };
  let per = Math.min(n, MAX_COLS);
  for (let p = 2; p <= Math.min(n, MAX_COLS); p++) if (zoomOf(p) > zoomOf(per) + 1e-9) per = p;
  const bands = Math.ceil(n / per), bandSlots = slotsOf(per);
  // columns are top-aligned in their band: the main path runs along one line, fans and leaves hang below
  const bandTop = []; let acc = 0;
  for (let b = 0; b < bands; b++) { bandTop.push(acc); acc += bandSlots[b] + 0.6; }
  cols.forEach((col, c) => {
    if (!col) return;
    const b = Math.floor(c / per), i = c % per, column = b % 2 ? per - 1 - i : i;
    let off = 0;
    col.forEach((id, j) => {
      if (labeled.has(id)) off += 0.5;
      const k = bandTop[b] + j + off;
      const x = Math.round((column * R + k * S) * 10) / 10, y = Math.round((column * R - k * S) * 10) / 10;
      for (const o of nodes.get(id)) { o.x = x; o.y = y; }
    });
  });
  // links between auto-placed entities read best as straight lines between the columns
  for (const [a, b, l] of edges) if (nodes.has(a) && nodes.has(b) && !l.pts && !l.via) l.via = 'straight';
  return ids;
}
