// Structured findings for validate/build/make: each error or warning string ("path: message") becomes
// { level, code, path, ids, msg }. Codes are stable; make.mjs picks fixes by code.
// ponytail: classified from the message text in one table instead of threading a code through ~50 call
// sites in resolve.mjs; test/findings.test.mjs pins every code, so a reworded message fails loudly.
const RULES = [
  ['overlap', /are (overlapping|touching)/],
  ['label-gap', /too close for the label/],
  ['too-many-entities', /entities — a step should show/],
  ['too-many-pills', /tag pills — too much text/],
  ['plain-cube', /blocks drawn as a plain cube/],
  ['short-missing', /missing `short`/],
  ['short-long', /^short ".*" is \d+ chars/],
  ['label-long', /^label line ".*" is \d+ chars/],
  ['sub-long', /^sub ".*" is \d+ chars/],
  ['link-label-long', /^label is \d+ chars — keep ≤ 28/],
  ['body-long', /^body has \d+ words/],
  ['lesson-unlisted', /not listed in any module/],
  ['lesson-unknown', /^unknown lesson "/],
  ['lesson-short', /^only \d+ steps — lessons read best/],
  ['lesson-long', /steps — consider splitting the lesson/],
  ['chapter-first', /read best when step 1 is an "overview"|lessons land best when step 1 states a problem/],
  ['chapter-last', /consider ending with a "recap" step/],
  ['no-inside', /components without `inside`/],
  ['story-sources', /story step without `sources`/],
  ['story-date', /story step without `date`/],
  ['panel-many', /panels in one scene/],
  ['metric-unlisted', /not listed in lesson\.metrics/],
  ['art', /^art\.|art is (only|drawn)|unknown art "/],
  ['look', /unknown look "|look is only used/],
  ['geometry', /needs (numeric x,y|x0,x1,y0,y1)/],
];

const split = (s) => { const i = s.indexOf(': '); return i > 0 ? [s.slice(0, i), s.slice(i + 2)] : ['', s]; };

// Entity/link ids a finding is about: quoted ids for pairs, the list after "cube:"/"inside`:", or the
// last path segment under .entities./.links.
function idsOf(code, path, msg) {
  if (code === 'overlap') return [...msg.matchAll(/"([^"]+)"/g)].slice(0, 2).map((m) => m[1]);
  if (code === 'label-gap') return [path.split('.links.')[1]].filter(Boolean);
  if (code === 'plain-cube' || code === 'no-inside') return (msg.split(/: |`: /)[1] || '').split(' — ')[0].split(',').map((x) => x.trim()).filter(Boolean);
  const m = /\.(?:entities|links)\.([^.[\]]+)$/.exec(path);
  return m ? [m[1]] : [];
}

export function toFindings(errors = [], warnings = []) {
  const one = (level) => (s) => {
    const [path, msg] = split(String(s));
    const code = (RULES.find(([, re]) => re.test(msg) || re.test(String(s))) || ['other'])[0];
    return { level, code, path, ids: idsOf(code, path, msg), msg: String(s) };
  };
  return [...errors.map(one('error')), ...warnings.map(one('warn'))];
}
