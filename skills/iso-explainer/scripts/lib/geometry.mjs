// Geometry checks on a resolved course: overlapping footprints, links too short to hold their label,
// crowded scenes and too many pills. Shared by validate.mjs and build.mjs.
const fp = (e) => {
  if (e.type === 'crowd' || e.type === 'zone') return [e.x0, e.x1, e.y0, e.y1];
  if (e.type === 'device') return [e.x - (e.d ?? 6) / 2, e.x + (e.d ?? 6) / 2, e.y - (e.w ?? 6) / 2, e.y + (e.w ?? 6) / 2];
  if (e.type === 'db') { const r = e.r ?? 1.7; return [e.x - r, e.x + r, e.y - r, e.y + r]; }
  if (e.type === 'queue' || e.type === 'panel' || e.type === 'ghost') return null;
  const hx = (e.d ?? e.s ?? 4) / 2, hy = (e.w ?? e.s ?? 4) / 2;
  return [e.x - hx, e.x + hx, e.y - hy, e.y + hy];
};
// Screen geometry (engine projection: 14(x+y), 7(x−y)); labels are 9.5 px JetBrains Mono pills.
const screen = (x, y) => [14 * (x + y), 7 * (x - y)];
const halfWidth = (e) => { const f = fp(e); return f ? 7 * ((f[1] - f[0]) + (f[3] - f[2])) : 0; }; // half of the diamond's width
const labelWidth = (text) => Math.max(...String(text).split('\n').map((l) => l.length)) * 5.8 + 22;

function checkScene(P, scene, warnings, reported) {
  const ents = Object.entries(scene.entities).filter(([, e]) => e.type !== 'zone' && e.type !== 'panel');
  for (let i = 0; i < ents.length; i++) for (let j = i + 1; j < ents.length; j++) {
    const a = fp(ents[i][1]), b = fp(ents[j][1]);
    if (!a || !b) continue;
    const ox = Math.min(a[1], b[1]) - Math.max(a[0], b[0]), oy = Math.min(a[3], b[3]) - Math.max(a[2], b[2]);
    if (ox > -1.5 && oy > -1.5) warnings.push(`${P}: "${ents[i][0]}" and "${ents[j][0]}" are ${ox > 0 && oy > 0 ? 'overlapping' : 'touching'} — keep ≥ 3 grid units between footprints (≥ 6 when labels/pills sit between them), or drop x/y and let the layout place them`);
  }
  // A labelled link whose objects nearly touch has nowhere to put its pill (the engine can set a label
  // beside a line, but not beside a line that has no length): it ends up on one of the objects.
  // Calibrated on real cases: below ~32 px of visible line the label lands on an object.
  for (const [id, l] of Object.entries(scene.links || {})) {
    const a = scene.entities[l.from], b = l.to && scene.entities[l.to];
    if (!l.label || !a || !b || l.pts?.length > 2 || typeof a.x !== 'number' || typeof b.x !== 'number') continue;
    const [ax, ay] = screen(a.x, a.y), [bx, by] = screen(b.x, b.y);
    const gap = Math.hypot(bx - ax, by - ay) - halfWidth(a) - halfWidth(b), key = `${P.replace(/\.steps\[\d+\]$/, '')}.links.${id}`;
    if (gap < 32 && !reported.has(key)) { reported.add(key); warnings.push(`${P}.links.${id}: "${l.from}" and "${l.to}" are too close for the label "${l.label}" (~${Math.max(0, Math.round(gap))} px of line; ~${Math.round(labelWidth(l.label))} px label) — it will sit on an object: move them apart, or drop x/y and let the layout place them`); }
  }
  const n = Object.keys(scene.entities).length;
  if (n > 14) warnings.push(`${P}: ${n} entities — a step should show ≤ 12 things`);
  const tags = Object.values(scene.entities).reduce((a, e) => a + (e.tags?.length || 0), 0);
  if (tags > 8) warnings.push(`${P}: ${tags} tag pills — too much text on the diagram; move detail to the body`);
}

// Geometry warnings for every lesson step and every native inside step of a resolved course.
export function checkGeometry(course) {
  const warnings = [], reported = new Set();
  for (const [lid, L] of Object.entries(course.lessons || {})) L.steps.forEach((s, si) => checkScene(`lessons.${lid}.steps[${si}]`, s.scene, warnings, reported));
  for (const [key, ins] of Object.entries(course.insides || {})) (ins.steps || []).forEach((s, si) => checkScene(`insides.${key}.steps[${si}]`, s.scene, warnings, reported));
  return warnings;
}

