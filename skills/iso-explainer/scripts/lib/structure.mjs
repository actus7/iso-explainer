// harvest --mode docs: reads a repository's structure (package manifests and workspaces, docker compose,
// Dockerfiles, Kubernetes manifests, .env examples) and proposes the components of an architecture tour:
// services, the infrastructure they talk to, and the links between them, each with the look that says what
// it is and the files that back it up. Everything is a *candidate*: the agent confirms it against the code
// before it goes into a course (fidelity rule, references/architecture-mode.md).
// ponytail: line-based YAML reading (compose/k8s keys at fixed indentation), JS and Python dependency
// tables only; a real YAML parser and more ecosystems when a repo needs them.
import fs from 'node:fs';
import path from 'node:path';

// build output and caches, plus code that is not the system: examples, fixtures, tests, docs
const SKIP = new Set(['node_modules', '.git', 'dist', 'build', 'out', '.next', '.nuxt', 'vendor', 'target', '.venv', 'venv', '__pycache__', 'coverage', '.turbo', '.cache', '.iso-explainer',
  'examples', 'example', 'samples', 'fixtures', '__fixtures__', 'test', 'tests', '__tests__', 'e2e', 'docs']);

// What a dependency, an image or an env key says about the thing on the other end.
// kind → look, label; matched against package names, image names and env keys.
const KINDS = {
  postgres: { look: 'database', label: 'postgres', deps: /^(pg|postgres|pg-promise|psycopg2?(-binary)?|psycopg|asyncpg)$/, image: /(^|\/)(postgres|postgis|timescale)/, env: /^(POSTGRES_\w+|PG(HOST|DATABASE|URL))$/ },
  // an ORM or DATABASE_URL says there is a database, not which one
  sql: { look: 'database', label: 'database', deps: /^(@prisma\/client|prisma|typeorm|sequelize|knex|drizzle-orm|sqlalchemy|django|peewee|tortoise-orm)$/, env: /^DATABASE_URL$/ },
  mysql: { look: 'database', label: 'mysql', deps: /^(mysql2?|pymysql|mysqlclient)$/, image: /(^|\/)(mysql|mariadb)/, env: /^MYSQL_\w+$/ },
  mongo: { look: 'database', label: 'mongodb', deps: /^(mongodb|mongoose|pymongo|motor)$/, image: /(^|\/)mongo/, env: /^MONGO(DB)?_(URL|URI)$/ },
  redis: { look: 'cache', label: 'redis', deps: /^(redis|ioredis|@upstash\/redis|django-redis)$/, image: /(^|\/)(redis|valkey|keydb)/, env: /^REDIS_(URL|HOST)$/ },
  queue: { look: 'queue', label: 'queue', deps: /^(amqplib|bullmq|bull|bee-queue|kafkajs|@aws-sdk\/client-sqs|celery|kombu|pika|aiokafka|confluent-kafka|nats)$/, image: /(^|\/)(rabbitmq|kafka|redpanda|nats|activemq)/, env: /^(AMQP_URL|RABBITMQ_\w+|KAFKA_\w+|SQS_\w+|NATS_URL)$/ },
  search: { look: 'search', label: 'search', deps: /^(@elastic\/elasticsearch|elasticsearch|@opensearch-project\/opensearch|meilisearch|typesense|algoliasearch)$/, image: /(^|\/)(elasticsearch|opensearch|meilisearch|typesense)/, env: /^(ELASTIC\w*|OPENSEARCH\w*|MEILI\w*)_(URL|HOST)$/ },
  storage: { look: 'storage', label: 'object storage', deps: /^(@aws-sdk\/client-s3|aws-sdk|minio|boto3|@google-cloud\/storage|@azure\/storage-blob)$/, image: /(^|\/)(minio|localstack)/, env: /^(S3_\w+|AWS_S3_\w+|MINIO_\w+)$/ },
  llm: { look: 'llm', label: 'LLM API', deps: /^(openai|@anthropic-ai\/sdk|anthropic|@google\/generative-ai|ollama|langchain|@langchain\/\w+|ai)$/, image: /(^|\/)(ollama|vllm|localai|text-generation-inference)/, env: /^(OPENAI|ANTHROPIC|GEMINI)_API_KEY$/ },
  payments: { look: 'external', label: 'payments', deps: /^(stripe|@stripe\/stripe-js|braintree|@adyen\/api-library|mercadopago)$/, env: /^(STRIPE|ADYEN|BRAINTREE|MERCADOPAGO)_\w+$/ },
  email: { look: 'external', label: 'email', deps: /^(nodemailer|@sendgrid\/mail|resend|postmark|mailgun\.js|@aws-sdk\/client-ses)$/, env: /^(SMTP|SENDGRID|RESEND|POSTMARK|MAILGUN)_\w+$/ },
  proxy: { look: 'balancer', label: 'proxy', image: /(^|\/)(nginx|traefik|haproxy|caddy|envoy)/ },
  monitor: { look: 'monitor', label: 'monitoring', image: /(^|\/)(prometheus|grafana|jaeger|otel|loki|datadog)/ },
};
// a container's name often says its role: [pattern, look, kind]
const NAME_LOOK = [[/worker|jobs?$|consumer|processor/i, 'worker', 'worker'], [/cron|scheduler|beat$/i, 'scheduler', 'scheduled'], [/gateway|edge/i, 'gateway', 'http'], [/proxy|nginx|traefik|caddy/i, 'balancer', 'http'], [/auth|keycloak|identity/i, 'auth', 'http']];
const HTTP = /^(express|fastify|koa|@nestjs\/core|hono|@hapi\/hapi|restify|fastapi|flask|django|starlette|aiohttp|gin|echo)$/;
// an app framework (a bare react/vue dependency is a component library, not something users open)
const WEB = /^(next|nuxt|@sveltejs\/kit|astro|vite|react-scripts|@angular\/core|@remix-run\/\w+|gatsby|expo)$/;
const WORKER = /^(bullmq|bull|celery|agenda|node-cron|cron|@temporalio\/worker|rq)$/;

const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const json = (f) => { try { return JSON.parse(read(f)); } catch { return null; } };
const slug = (s) => String(s).toLowerCase().replace(/^@[^/]+\//, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'x';

function files(root, test, depth = 4, acc = [], dir = root, d = 0) {
  if (d > depth) return acc;
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }); } catch { return acc; }
  for (const e of ents) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP.has(e.name) && !e.name.startsWith('.')) files(root, test, depth, acc, f, d + 1); }
    else if (test(e.name, path.relative(root, f))) acc.push(f);
  }
  return acc;
}

// docker compose: services with image/build, depends_on, environment keys. Two-space or four-space indents.
export function parseCompose(text) {
  const services = {}; let inServices = false, svc = null, key = null, unit = 0;
  for (const raw of text.split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const ind = raw.length - raw.trimStart().length, line = raw.trim();
    if (ind === 0) { inServices = /^services:\s*$/.test(line); svc = null; continue; }
    if (!inServices) continue;
    if (!unit) unit = ind;
    if (ind === unit && /^[\w.-]+:\s*$/.test(line)) { svc = services[line.slice(0, -1)] = { image: null, build: null, depends: [], env: [] }; key = null; continue; }
    if (!svc) continue;
    if (ind === unit * 2) {
      const m = /^([\w-]+):\s*(.*)$/.exec(line);
      if (!m) continue;
      key = m[1];
      const v = m[2].replace(/\s+#.*$/, '');
      if (key === 'image') svc.image = v.replace(/["']/g, '');
      // build: ./dir | build: { context: ., target: web } | build:\n  context: ./dir
      if (key === 'build') svc.build = /context:\s*["']?([^,}"'\s]+)/.exec(v)?.[1] || (v && !v.startsWith('{') ? v.replace(/["']/g, '') : '.');
      if (key === 'depends_on' && v.startsWith('[')) svc.depends.push(...v.replace(/[[\]"'\s]/g, '').split(',').filter(Boolean));
      continue;
    }
    if (ind > unit * 2 && key === 'build') { const m = /^context:\s*["']?([^"'\s]+)/.exec(line); if (m) svc.build = m[1]; }
    if (ind > unit * 2 && key === 'depends_on' && ind <= unit * 3) { const m = /^-\s*["']?([\w.-]+)|^([\w.-]+):/.exec(line); if (m) svc.depends.push(m[1] || m[2]); }
    if (ind > unit * 2 && key === 'environment') { const m = /^-?\s*["']?([A-Z][A-Z0-9_]*)\s*[:=]/.exec(line); if (m) svc.env.push(m[1]); }
  }
  return services;
}

// ids are slugs (single hyphens): a double hyphen can never make two pairs collide
export const linkKey = (from, to) => `${from}--${to}`;
const kindOf = (name, field) => Object.entries(KINDS).find(([, k]) => k[field]?.test(name))?.[0];

export function collectStructure(repo) {
  const entities = {}, links = {}, sources = new Set(), warnings = [];
  const ev = (id, f) => { (entities[id].evidence ||= []); const r = path.relative(repo, f).split(path.sep).join('/'); if (!entities[id].evidence.includes(r)) entities[id].evidence.push(r); sources.add(r); };
  const link = (from, to, f) => { if (from === to || !entities[from] || !entities[to]) return; const id = linkKey(from, to); links[id] ||= { from, to, evidence: [] }; const r = path.relative(repo, f).split(path.sep).join('/'); if (!links[id].evidence.includes(r)) links[id].evidence.push(r); };
  const infra = {}; // kind → entity id, so a compose service and a client library meet in one box
  const addInfra = (kind, id, f) => { const k = KINDS[kind]; id = infra[kind] || id || kind; infra[kind] = id; entities[id] ||= { look: k.look, label: k.label, kind }; ev(id, f); return id; };

  // 1. apps: package.json / pyproject / requirements in the repo (workspaces included), skipping the root of a monorepo
  const manifests = files(repo, (n) => ['package.json', 'pyproject.toml', 'requirements.txt'].includes(n));
  const apps = [];
  for (const f of manifests) {
    const dir = path.dirname(f), name = path.basename(f);
    let deps = [], webDeps = null, pkgName = path.basename(dir === repo ? repo : dir), entry = null;
    if (name === 'package.json') {
      const p = json(f); if (!p) { warnings.push(`${path.relative(repo, f).split(path.sep).join('/')}: not valid JSON, skipped`); continue; }
      if (p.workspaces && dir === repo && !p.dependencies) continue; // monorepo root: the workspaces are the apps
      deps = Object.keys({ ...p.dependencies, ...p.peerDependencies }); webDeps = Object.keys({ ...p.dependencies, ...p.devDependencies }); pkgName = p.name || pkgName; entry = p.main || p.scripts?.start || null;
    } else {
      deps = [...read(f).matchAll(/^\s*["']?([A-Za-z0-9_.-]+)(?:\[[^\]]*\])?\s*(?:[<>=~!;"',]|$)/gm)].map((m) => m[1].toLowerCase()).filter((d) => !/^(name|version|requires|python|dependencies|build-backend|description|readme|license)$/.test(d));
    }
    const http = deps.some((d) => HTTP.test(d)), web = (webDeps || deps).some((d) => WEB.test(d)), worker = deps.some((d) => WORKER.test(d));
    const talks = [...new Set(deps.map((d) => kindOf(d, 'deps')).filter(Boolean))];
    if (!http && !web && !worker && !talks.length) continue; // a library or tooling package, not a running component
    let id = slug(pkgName);
    if (apps.some((x) => x.id === id && x.dir !== dir)) id = slug(`${path.basename(path.dirname(dir))}-${id}`); // apps/api and ml/api
    apps.push({ id, dir, f, http, web, worker, talks, entry });
  }
  for (const a of apps) {
    const byName = NAME_LOOK.find(([re]) => re.test(a.id))?.[1];
    const look = a.web && !a.http ? null : byName || (a.http ? 'service' : a.worker ? 'worker' : 'service');
    entities[a.id] ||= { ...(look ? { look } : { type: 'device', form: 'laptop' }), label: a.id, kind: a.web && !a.http ? 'web' : a.http ? 'http' : 'worker', ...(a.entry ? { entry: a.entry } : {}) };
    ev(a.id, a.f);
  }

  // 2. docker compose: what runs. An image says what infrastructure it is; a service built from an app's
  // folder is that app (several services from one folder, e.g. web + worker targets, each become a component
  // that inherits the app's clients). depends_on → links.
  for (const f of files(repo, (n) => /^(docker-)?compose[\w.-]*\.ya?ml$/i.test(n), 2)) {
    const svcs = parseCompose(read(f)), base = path.dirname(f), idOf = {}, appOf = {};
    for (const [name, s] of Object.entries(svcs)) {
      const ctx = s.build != null ? path.resolve(base, s.build) : null;
      appOf[name] = apps.find((a) => (ctx && a.dir === ctx) || slug(name) === a.id || path.basename(a.dir) === name) || null;
    }
    const shared = (a) => Object.values(appOf).filter((x) => x === a).length > 1;
    for (const [name, s] of Object.entries(svcs)) {
      const kind = s.image && kindOf(s.image, 'image');
      if (kind) { idOf[name] = addInfra(kind, slug(name), f); continue; }
      const app = appOf[name];
      if (app && !shared(app)) { idOf[name] = app.id; ev(app.id, f); continue; }
      const id = slug(name), byName = NAME_LOOK.find(([re]) => re.test(name));
      const web = app?.web && !byName && /web|front|ui|console|site|app/i.test(name);
      entities[id] ||= web ? { type: 'device', form: 'laptop', label: name, kind: 'web' } : { look: byName?.[1] || 'service', label: name, kind: byName?.[2] || 'http' };
      ev(id, f); if (app) { ev(id, app.f); app.services = [...(app.services || []), id]; } idOf[name] = id;
      for (const k of new Set(s.env.map((e) => kindOf(e, 'env')).filter(Boolean))) link(id, addInfra(k, null, f), f);
    }
    for (const [name, s] of Object.entries(svcs)) for (const d of s.depends) if (idOf[d]) link(idOf[name], idOf[d], f);
  }
  // an app that runs as several services is drawn as those services
  for (const a of apps) if (a.services) { delete entities[a.id]; for (const k of Object.keys(links)) if (links[k].from === a.id || links[k].to === a.id) delete links[k]; }

  // the clients each app depends on, once compose has named the infrastructure boxes
  for (const a of apps) for (const from of a.services || [a.id]) for (const k of a.talks) link(from, addInfra(k, null, a.f), a.f);

  // 3. Kubernetes: Deployments/StatefulSets/CronJobs name components; images say what they are
  for (const f of files(repo, (n, r) => /\.ya?ml$/i.test(n) && /(^|[\\/])(k8s|kubernetes|deploy|manifests|helm|charts)[\\/]/i.test(r), 5)) {
    for (const doc of read(f).split(/^---\s*$/m)) {
      const kind = /^kind:\s*(Deployment|StatefulSet|CronJob|DaemonSet)\s*$/m.exec(doc)?.[1];
      const name = /^metadata:\s*\n(?:\s+.*\n)*?\s+name:\s*["']?([\w.-]+)/m.exec(doc)?.[1];
      if (!kind || !name || name.includes('{{')) continue;
      const img = /^\s+image:\s*["']?([^\s"']+)/m.exec(doc)?.[1] || '';
      const ik = kindOf(img, 'image');
      if (ik) { addInfra(ik, slug(name), f); continue; }
      const id = apps.find((a) => a.id === slug(name))?.id || slug(name);
      entities[id] ||= { look: kind === 'CronJob' ? 'scheduler' : 'service', label: name, kind: kind === 'CronJob' ? 'scheduled' : 'http' };
      ev(id, f);
      // container env names (DATABASE_URL, REDIS_URL…) say what the workload talks to
      for (const m of doc.matchAll(/^\s*-?\s*name:\s*["']?([A-Z][A-Z0-9_]*)["']?\s*$/gm)) { const k = kindOf(m[1], 'env'); if (k) link(id, addInfra(k, null, f), f); }
    }
  }

  // 4. env examples: which outside services the apps are configured for
  for (const f of files(repo, (n) => /^\.env\.(example|sample|template)$|^env\.example$/i.test(n), 3)) {
    const keys = [...read(f).matchAll(/^\s*(?:export\s+)?([A-Z][A-Z0-9_]*)\s*=/gm)].map((m) => m[1]);
    const app = apps.find((a) => path.dirname(f) === a.dir) || (apps.length === 1 ? apps[0] : null);
    for (const k of new Set(keys.map((key) => kindOf(key, 'env')).filter(Boolean))) { const id = addInfra(k, null, f); for (const from of app?.services || (app ? [app.id] : [])) link(from, id, f); }
  }

  const dbs = ['postgres', 'mysql', 'mongo'].filter((k) => infra[k]);
  if (infra.sql && dbs.length === 1) {
    const from = infra.sql, to = infra[dbs[0]];
    for (const f2 of entities[from].evidence || []) ev(to, path.join(repo, f2));
    for (const [k, l] of Object.entries(links)) if (l.to === from) { delete links[k]; link(l.from, to, path.join(repo, l.evidence[0] || '')); }
    delete entities[from];
  }

  const dockerfiles = files(repo, (n) => /^Dockerfile(\.[\w-]+)?$/.test(n), 4).map((f) => path.relative(repo, f).split(path.sep).join('/'));
  // the user reaches the system through the web app, the proxy, or the HTTP service nobody else calls
  const called = new Set(Object.values(links).map((l) => l.to));
  const edge = Object.keys(entities).find((id) => entities[id].kind === 'web') || Object.keys(entities).find((id) => entities[id].look === 'balancer')
    || Object.keys(entities).find((id) => entities[id].kind === 'http' && !called.has(id));
  if (edge && entities[edge].kind !== 'web') { entities.user = { type: 'device', form: 'laptop', label: 'client', kind: 'client' }; links[linkKey('user', edge)] = { from: 'user', to: edge, evidence: [] }; }
  // a web app and an API in the same repo: the web app calls it
  const web = Object.keys(entities).filter((id) => entities[id].kind === 'web'), apis = Object.keys(entities).filter((id) => entities[id].kind === 'http');
  if (web.length && apis.length === 1) for (const w of web) if (!links[linkKey(w, apis[0])]) links[linkKey(w, apis[0])] = { from: w, to: apis[0], evidence: [], inferred: true };

  return { repo, generated: new Date().toISOString(), candidate: true, entities, links, dockerfiles, sources: [...sources].sort(), warnings };
}

// A docs-mode course skeleton from the structure: one overview step with the whole scene, then one focus
// step per component (the rest dimmed). Texts are placeholders the agent rewrites from the code; every
// main component still needs its `inside` (make reports it as needs-content).
export function skeletonCourse(st, { id, title }) {
  const ents = {}, lnks = {};
  for (const [eid, e] of Object.entries(st.entities)) {
    const { kind, evidence, entry, look, label, ...rest } = e;
    ents[eid] = rest.type === 'device' ? { ...rest, label } : { type: 'block', look, label: [label] };
  }
  for (const [lid, l] of Object.entries(st.links)) lnks[lid] = { from: l.from, to: l.to };
  const all = (focus) => Object.fromEntries(Object.keys(ents).map((k) => [k, !focus || k === focus || st.links[linkKey(focus, k)] || st.links[linkKey(k, focus)] ? k : { use: k, dim: 0.7 }]));
  const main = Object.keys(ents).filter((k) => st.entities[k].kind !== 'client');
  const steps = [
    { short: 'Overview', chapter: 'overview', title: `${title} on one screen`, body: ['TODO: what the system does and how a request crosses it.'], scene: { entities: all(null), links: Object.fromEntries(Object.keys(lnks).map((k) => [k, k])) } },
    ...main.map((k) => ({ short: String(st.entities[k].label).slice(0, 14), title: `TODO: the role of ${st.entities[k].label}`, body: [`TODO: what ${st.entities[k].label} does, from ${st.entities[k].evidence?.[0] || 'the code'}.`], scene: { entities: all(k), links: Object.fromEntries(Object.keys(lnks).map((l) => [l, l])) } })),
  ];
  return {
    meta: { id, mode: 'docs', title: `${title} — Architecture`, description: 'TODO', locale: 'en' },
    lessons: [{ id: 'overview', title: `How ${title} fits together`, summary: 'TODO', defs: { entities: ents, links: lnks }, steps }],
  };
}

export function structureMarkdown(st) {
  const e = Object.entries(st.entities), l = Object.values(st.links);
  return `# Structure (candidates)\n\nRead from \`${st.repo}\`. Every component and link below is a **candidate**: confirm it in the code before it goes into the course; drop what is tooling, add what the files do not show.\n\n## Components (${e.length})\n${e.map(([id, x]) => `- **${id}** · ${x.look || x.type} · ${x.kind}${x.entry ? ` · entry \`${x.entry}\`` : ''} — ${(x.evidence || []).map((f) => `\`${f}\``).join(', ') || 'inferred'}`).join('\n')}\n\n## Links (${l.length})\n${l.map((x) => `- ${x.from} → ${x.to}${x.inferred ? ' _(inferred: web app + single API)_' : ''} — ${x.evidence.map((f) => `\`${f}\``).join(', ') || 'inferred'}`).join('\n')}\n${st.warnings?.length ? `\n## Could not read\n${st.warnings.map((w) => `- ${w}`).join('\n')}\n` : ''}${st.dockerfiles.length ? `\n## Dockerfiles\n${st.dockerfiles.map((f) => `- \`${f}\``).join('\n')}\n` : ''}`;
}
