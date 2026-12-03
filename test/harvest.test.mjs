// harvest: docs mode reads a repo's structure into candidates and a course skeleton; story mode masks
// secrets, keeps agent sessions opt-in, and says when it found nothing (exit 3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { checkCourse } from '../skills/iso-explainer/scripts/lib/resolve.mjs';
import { parseCompose } from '../skills/iso-explainer/scripts/lib/structure.mjs';

const PKG = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(PKG, 'bin', 'iso-explainer.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'isx-harvest-'));
const run = (...a) => spawnSync(process.execPath, [CLI, 'harvest', ...a], { encoding: 'utf8', cwd: tmp });
const write = (root, files) => { for (const [f, body] of Object.entries(files)) { const p = path.join(root, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, typeof body === 'string' ? body : JSON.stringify(body, null, 2)); } return root; };

const shop = write(path.join(tmp, 'shop'), {
  'package.json': { name: 'shop', private: true, workspaces: ['apps/*'], devDependencies: { typescript: '5' } },
  'apps/api/package.json': { name: '@shop/api', main: 'src/server.ts', dependencies: { express: '4', pg: '8', ioredis: '5', stripe: '14' } },
  'apps/api/.env.example': 'DATABASE_URL=postgres://localhost/shop\nOPENAI_API_KEY=\n',
  'apps/web/package.json': { name: '@shop/web', dependencies: { next: '14', react: '18' } },
  'packages/ui/package.json': { name: '@shop/ui', dependencies: { react: '18' }, peerDependencies: {} },
  'docker-compose.yml': 'services:\n  db:\n    image: postgres:16\n  cache:\n    image: "redis:7"\n  api:\n    build: ./apps/api\n    depends_on:\n      - db\n      - cache\n  web:\n    build: ./apps/web\n    depends_on: [api]\n',
  'apps/api/Dockerfile': 'FROM node:20\n',
  'k8s/report.yaml': 'apiVersion: batch/v1\nkind: CronJob\nmetadata:\n  name: daily-report\nspec:\n  jobTemplate:\n    spec:\n      template:\n        spec:\n          containers:\n            - name: report\n              image: ghcr.io/shop/report:1\n              env:\n                - name: DATABASE_URL\n                  value: postgres://db/shop\n',
});

test('compose services, images, depends_on (list and inline) are read', () => {
  const s = parseCompose(fs.readFileSync(path.join(shop, 'docker-compose.yml'), 'utf8'));
  assert.deepEqual(Object.keys(s), ['db', 'cache', 'api', 'web']);
  assert.equal(s.cache.image, 'redis:7');
  assert.deepEqual(s.api.depends, ['db', 'cache']);
  assert.deepEqual(s.web.depends, ['api']);
});

test('docs mode: candidate components with looks and evidence, links, and a skeleton that validates', async () => {
  const r = run(shop, '--mode', 'docs', '--out', 'out/structure', '--id', 'shop');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const st = JSON.parse(fs.readFileSync(path.join(tmp, 'out', 'structure.json'), 'utf8'));
  const e = st.entities;
  assert.equal(e.api.look, 'service');
  assert.equal(e.web.type, 'device', 'a web front end is drawn as the device the user holds');
  assert.equal(e.db.look, 'database', 'the compose service and the pg client meet in one box');
  assert.equal(e.cache.look, 'cache');
  assert.equal(e.payments.look, 'external');
  assert.equal(e.llm.look, 'llm');
  assert.ok(!e.ui, 'a UI library is not a running component');
  assert.ok(e.db.evidence.includes('docker-compose.yml') && e.db.evidence.includes('apps/api/package.json'));
  const pairs = Object.values(st.links).map((l) => `${l.from}>${l.to}`);
  for (const p of ['api>db', 'api>cache', 'api>payments', 'api>llm', 'web>api', 'daily-report>db']) assert.ok(pairs.includes(p), `${p} in ${pairs}`);
  assert.match(fs.readFileSync(path.join(tmp, 'out', 'structure.md'), 'utf8'), /candidate/);
  const course = path.join(tmp, 'out', 'structure.course.json');
  const { errors } = await checkCourse(course);
  assert.deepEqual(errors, []);
  const c = JSON.parse(fs.readFileSync(course, 'utf8'));
  assert.equal(c.meta.mode, 'docs');
  assert.equal(c.lessons[0].steps.length, 1 + Object.keys(e).filter((k) => e[k].kind !== 'client').length);
});

test('docs mode: an ORM joins the one concrete database, same-named apps stay apart, bad manifests are reported', () => {
  const repo = write(path.join(tmp, 'mono'), {
    'apps/api/package.json': { name: 'api', dependencies: { express: '4', prisma: '5', pg: '8' } },
    'ml/api/package.json': { name: 'api', dependencies: { fastify: '4' } },
    'tools/broken/package.json': '{ not json',
  });
  const r = run(repo, '--mode', 'docs', '--out', 'out/mono');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const st = JSON.parse(fs.readFileSync(path.join(tmp, 'out', 'mono.json'), 'utf8'));
  assert.ok(st.entities.api && st.entities['ml-api'], Object.keys(st.entities).join());
  assert.ok(!Object.values(st.entities).some((x) => x.kind === 'sql'), 'no second, generic database box');
  assert.ok(Object.values(st.links).some((l) => l.from === 'api' && st.entities[l.to]?.look === 'database'));
  assert.match(st.warnings.join(), /tools\/broken\/package\.json/);
});

test('docs mode on an empty folder exits 3', () => {
  const r = run(fs.mkdtempSync(path.join(tmp, 'empty-')), '--mode', 'docs', '--out', 'out/none');
  assert.equal(r.status, 3);
});

test('story mode masks secrets with English placeholders and leaves agent sessions out by default', () => {
  // fake keys assembled at runtime: written whole, they trip GitHub secret scanning on this repo
  const sk = ['sk', 'live', '51Habcdefghijklmnop'].join('_'), whsec = ['whsec', 'abcdefghijklmnopqrstuvwx'].join('_');
  const repo = write(path.join(tmp, 'story'), {
    'docs/adr/0001-use-stripe.md': `# 1. Use Stripe\n\nStatus: accepted\n\n## Context\nWe chose Stripe because the old PSP was slow. Test key ${sk} and webhook ${whsec}.` + '\nAWS_SECRET_ACCESS_KEY=wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY\nConfig: `{ "client_secret": "s3cr3tJsonValue99" }`\n',
  });
  const r = run(repo, '--out', 'out/dossier');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const md = fs.readFileSync(path.join(tmp, 'out', 'dossier.md'), 'utf8');
  for (const leak of ['sk_live_51H', 'whsec_abc', 'wJalrXUtnFEMI', 's3cr3tJson']) assert.ok(!md.includes(leak), `${leak} leaked`);
  assert.match(md, /\[secret\]/);
  assert.match(md, /`docs\/adr\/0001-use-stripe\.md`/, 'paths read the same on Windows and Linux');
  assert.equal(JSON.parse(fs.readFileSync(path.join(tmp, 'out', 'dossier.json'), 'utf8')).sessions.length, 0);
});

test('story mode on a folder with nothing to tell exits 3', () => {
  const r = run(fs.mkdtempSync(path.join(tmp, 'blank-')), '--out', 'out/blank');
  assert.equal(r.status, 3);
  assert.match(r.stderr, /empty dossier/);
});
