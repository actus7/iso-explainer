// iso-explainer · app.js — the course shell around the Stage.
// Reads the compiled course from window.__COURSE__ (produced by scripts/build.mjs).
import { Stage, iconHTML, renderPanel, themed, withDefaults, ART } from './engine.js';

/* ───────────── strings ───────────── */
const STRINGS = {
  en: {
    course: 'Course', lessons: '{n} lessons', lessonOf: 'Lesson {i} of {n}', min: '{n} min', steps: '{n} steps',
    beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced',
    stepOf: 'Step {n} / {total}', inThisLesson: 'In this lesson', stepCount: 'Step {n} of {total}',
    back: 'Back', next: 'Next: {title}', nextLesson: 'Next lesson', finish: 'Finish lesson', finishCourse: 'Finish course',
    whatChanged: 'What changed', youLearn: 'You’ll learn', progress: 'Progress',
    replay: 'Replay', pause: 'Pause', play: 'Play', fit: 'Fit', full: 'Full screen',
    hint: '<kbd>←</kbd> <kbd>→</kbd> step · <kbd>R</kbd> replay · <kbd>Space</kbd> pause',
    search: 'Search lessons & concepts…', noResults: 'Nothing found', soon: 'Coming soon', soonToast: '“{title}” is coming soon',
    done: 'Lesson complete', courseDone: 'Course complete — nice work!', readAloud: 'Read aloud', stopReading: 'Stop reading',
    theme: 'Toggle theme', menu: 'Open the course menu', close: 'Close',
    warn: 'Watch out', tip: 'Good to know', insight: 'Key idea', next_: 'Coming up',
    setup: 'Setup', problem: 'Problem', technique: 'Technique', solution: 'Solution', tradeoff: 'Trade-off', recap: 'Recap', case: 'Case',
    req: 'request', res: 'response', slow: 'slow request', heavy: 'heavy request', mine: 'your request', write: 'write', kill: 'invalidate',
    msg: 'message', poison: 'poison message', push: 'server push', empty: 'empty response', ping: 'health check', fail: 'failed request',
    retry: 'retry', event: 'event', inside: 'inside', seeInside: 'Look inside', noInside: '“{name}” has no inside view — try a box with a magnifier', insideHint: 'Click a box with a magnifier to see how it works inside',
    overview: 'Overview', component: 'Component', flow: 'Flow', data: 'Data', integration: 'Integration', failure: 'Failure', decision: 'Decision', risk: 'Risk', proposal: 'Proposal',
    metricLabels: { latency: 'Latency', p50: 'p50 latency', p99: 'p99 latency', throughput: 'Throughput', errors: 'Errors', cost: 'Cost / month', servers: 'Servers', uptime: 'Uptime', util: 'Utilization', hitRate: 'Cache hit rate', queue: 'Queue depth' },
  },
  'pt-BR': {
    course: 'Curso', lessons: '{n} lições', lessonOf: 'Lição {i} de {n}', min: '{n} min', steps: '{n} passos',
    beginner: 'Iniciante', intermediate: 'Intermediário', advanced: 'Avançado',
    stepOf: 'Passo {n} / {total}', inThisLesson: 'Nesta lição', stepCount: 'Passo {n} de {total}',
    back: 'Voltar', next: 'Próximo: {title}', nextLesson: 'Próxima lição', finish: 'Concluir lição', finishCourse: 'Concluir curso',
    whatChanged: 'O que mudou', youLearn: 'Você vai aprender', progress: 'Progresso',
    replay: 'Repetir', pause: 'Pausar', play: 'Continuar', fit: 'Ajustar', full: 'Tela cheia',
    hint: '<kbd>←</kbd> <kbd>→</kbd> passo · <kbd>R</kbd> repetir · <kbd>Espaço</kbd> pausar',
    search: 'Buscar lições e conceitos…', noResults: 'Nada encontrado', soon: 'Em breve', soonToast: '“{title}” chega em breve',
    done: 'Lição concluída', courseDone: 'Curso concluído — mandou bem!', readAloud: 'Ler em voz alta', stopReading: 'Parar leitura',
    theme: 'Alternar tema', menu: 'Abrir o menu do curso', close: 'Fechar',
    warn: 'Atenção', tip: 'Bom saber', insight: 'Ideia-chave', next_: 'A seguir',
    setup: 'Contexto', problem: 'Problema', technique: 'Técnica', solution: 'Solução', tradeoff: 'Trade-off', recap: 'Resumo', case: 'Caso',
    req: 'requisição', res: 'resposta', slow: 'requisição lenta', heavy: 'requisição pesada', mine: 'sua requisição', write: 'escrita', kill: 'invalidação',
    msg: 'mensagem', poison: 'mensagem venenosa', push: 'push do servidor', empty: 'resposta vazia', ping: 'health check', fail: 'falha',
    retry: 'nova tentativa', event: 'evento', inside: 'por dentro', seeInside: 'Ver por dentro', noInside: '“{name}” não tem visão interna — clique numa caixa com lupa', insideHint: 'Clique numa caixa com lupa para ver como ela funciona por dentro',
    overview: 'Visão geral', component: 'Componente', flow: 'Fluxo', data: 'Dados', integration: 'Integração', failure: 'Falha', decision: 'Decisão', risk: 'Risco', proposal: 'Proposta',
    metricLabels: { latency: 'Latência', p50: 'Latência p50', p99: 'Latência p99', throughput: 'Vazão', errors: 'Erros', cost: 'Custo / mês', servers: 'Servidores', uptime: 'Disponibilidade', util: 'Utilização', hitRate: 'Acerto no cache', queue: 'Fila' },
  },
  es: {
    course: 'Curso', lessons: '{n} lecciones', lessonOf: 'Lección {i} de {n}', min: '{n} min', steps: '{n} pasos',
    beginner: 'Principiante', intermediate: 'Intermedio', advanced: 'Avanzado',
    stepOf: 'Paso {n} / {total}', inThisLesson: 'En esta lección', stepCount: 'Paso {n} de {total}',
    back: 'Atrás', next: 'Siguiente: {title}', nextLesson: 'Siguiente lección', finish: 'Terminar lección', finishCourse: 'Terminar curso',
    whatChanged: 'Qué cambió', youLearn: 'Aprenderás', progress: 'Progreso',
    replay: 'Repetir', pause: 'Pausa', play: 'Seguir', fit: 'Ajustar', full: 'Pantalla completa',
    hint: '<kbd>←</kbd> <kbd>→</kbd> paso · <kbd>R</kbd> repetir · <kbd>Espacio</kbd> pausa',
    search: 'Buscar lecciones y conceptos…', noResults: 'Sin resultados', soon: 'Pronto', soonToast: '“{title}” llega pronto',
    done: 'Lección completada', courseDone: '¡Curso completado!', readAloud: 'Leer en voz alta', stopReading: 'Detener lectura',
    theme: 'Cambiar tema', menu: 'Abrir el menú', close: 'Cerrar',
    warn: 'Cuidado', tip: 'Bueno saber', insight: 'Idea clave', next_: 'A continuación',
    setup: 'Contexto', problem: 'Problema', technique: 'Técnica', solution: 'Solución', tradeoff: 'Compromiso', recap: 'Resumen', case: 'Caso',
    req: 'petición', res: 'respuesta', slow: 'petición lenta', heavy: 'petición pesada', mine: 'tu petición', write: 'escritura', kill: 'invalidación',
    msg: 'mensaje', poison: 'mensaje venenoso', push: 'push del servidor', empty: 'respuesta vacía', ping: 'health check', fail: 'fallo',
    retry: 'reintento', event: 'evento', inside: 'por dentro', seeInside: 'Ver por dentro', noInside: '“{name}” no tiene vista interna — prueba una caja con lupa', insideHint: 'Haz clic en una caja con lupa para ver cómo funciona por dentro',
    overview: 'Visión general', component: 'Componente', flow: 'Flujo', data: 'Datos', integration: 'Integración', failure: 'Fallo', decision: 'Decisión', risk: 'Riesgo', proposal: 'Propuesta',
    metricLabels: { latency: 'Latencia', p50: 'Latencia p50', p99: 'Latencia p99', throughput: 'Rendimiento', errors: 'Errores', cost: 'Costo / mes', servers: 'Servidores', uptime: 'Disponibilidad', util: 'Utilización', hitRate: 'Aciertos de caché', queue: 'Cola' },
  },
};

// meta.mode "docs": same look, vocabulary of an architecture walkthrough instead of a course.
const DOCS_STRINGS = {
  en: { whatChanged: 'In this step', course: 'System', lessons: '{n} views', lessonOf: 'View {i} of {n}', inThisLesson: 'In this walkthrough', youLearn: 'Key points', nextLesson: 'Next view', finishCourse: 'End of tour', courseDone: 'End of the architecture tour', search: 'Search components & flows…' },
  'pt-BR': { whatChanged: 'Neste passo', course: 'Sistema', lessons: '{n} visões', lessonOf: 'Visão {i} de {n}', inThisLesson: 'Neste fluxo', youLearn: 'Pontos-chave', nextLesson: 'Próxima visão', finishCourse: 'Fim do tour', courseDone: 'Fim do tour pela arquitetura', search: 'Buscar componentes e fluxos…' },
  es: { whatChanged: 'En este paso', course: 'Sistema', lessons: '{n} vistas', lessonOf: 'Vista {i} de {n}', inThisLesson: 'En este recorrido', youLearn: 'Puntos clave', nextLesson: 'Siguiente vista', finishCourse: 'Fin del recorrido', courseDone: 'Fin del recorrido por la arquitectura', search: 'Buscar componentes y flujos…' },
};
// meta.mode "story": the project's history — each step is a decision/event with its motivation and sources.
const STORY_STRINGS = {
  en: { course: 'Project', lessons: '{n} chapters', lessonOf: 'Chapter {i} of {n}', inThisLesson: 'Timeline', youLearn: 'Decisions in this phase', whatChanged: 'In the architecture', nextLesson: 'Next chapter', finishCourse: 'The end (so far)', courseDone: 'That is the story so far', search: 'Search decisions, flows and sources…' },
  'pt-BR': { course: 'Projeto', lessons: '{n} capítulos', lessonOf: 'Capítulo {i} de {n}', inThisLesson: 'Linha do tempo', youLearn: 'Decisões desta fase', whatChanged: 'Na arquitetura', nextLesson: 'Próximo capítulo', finishCourse: 'Fim (até aqui)', courseDone: 'Essa é a história até aqui', search: 'Buscar decisões, fluxos e fontes…' },
  es: { course: 'Proyecto', lessons: '{n} capítulos', lessonOf: 'Capítulo {i} de {n}', inThisLesson: 'Línea de tiempo', youLearn: 'Decisiones de esta fase', whatChanged: 'En la arquitectura', nextLesson: 'Siguiente capítulo', finishCourse: 'Fin (por ahora)', courseDone: 'Esta es la historia hasta ahora', search: 'Buscar decisiones, flujos y fuentes…' },
};
const RECORD_STRINGS = {
  en: { context: 'Context', decision: 'Decision', alternatives: 'Alternatives considered', consequences: 'Consequences', sources: 'Sources', accepted: 'accepted', proposed: 'proposed', superseded: 'superseded', rejected: 'rejected', deprecated: 'deprecated', motivation: 'Motivation', alternative: 'Alternative', consequence: 'Consequence', incident: 'Incident', migration: 'Migration', milestone: 'Milestone', learning: 'Lesson learned' },
  'pt-BR': { context: 'Contexto', decision: 'Decisão', alternatives: 'Alternativas consideradas', consequences: 'Consequências', sources: 'Fontes', accepted: 'aceita', proposed: 'proposta', superseded: 'substituída', rejected: 'rejeitada', deprecated: 'obsoleta', motivation: 'Motivação', alternative: 'Alternativa', consequence: 'Consequência', incident: 'Incidente', migration: 'Migração', milestone: 'Marco', learning: 'Aprendizado' },
  es: { context: 'Contexto', decision: 'Decisión', alternatives: 'Alternativas consideradas', consequences: 'Consecuencias', sources: 'Fuentes', accepted: 'aceptada', proposed: 'propuesta', superseded: 'reemplazada', rejected: 'rechazada', deprecated: 'obsoleta', motivation: 'Motivación', alternative: 'Alternativa', consequence: 'Consecuencia', incident: 'Incidente', migration: 'Migración', milestone: 'Hito', learning: 'Aprendizaje' },
};
const C = window.__COURSE__;
Object.assign(ART, C.art || {}); // course artwork drawn on block faces
const META = C.meta || {};
const LOCALE = META.locale || 'en';
const STORY = META.mode === 'story';
const DOCS = META.mode === 'docs' || STORY; // story shares docs behaviour (no course progress)
const pickLocale = (table) => table[LOCALE] || table[LOCALE.split('-')[0]] || {};
const S = {
  ...STRINGS.en, ...pickLocale(STRINGS), ...RECORD_STRINGS.en, ...pickLocale(RECORD_STRINGS),
  ...(DOCS && !STORY ? { ...DOCS_STRINGS.en, ...pickLocale(DOCS_STRINGS) } : {}),
  ...(STORY ? { ...STORY_STRINGS.en, ...pickLocale(STORY_STRINGS) } : {}),
  ...(META.strings || {}),
};
const t = (k, vars) => (S[k] ?? k).replace(/\{(\w+)\}/g, (m, v) => (vars && v in vars ? vars[v] : m));
const nf = (v, o) => new Intl.NumberFormat(LOCALE, o).format(v);
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const I = iconHTML;

/* ───────────── storage ───────────── */
const NS = `isx:${META.id || 'course'}:`;
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(NS + k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch {} },
};

/* ───────────── course index ───────────── */
const MODULES = C.modules;
const FLAT = MODULES.flatMap((m) => m.lessons.map((l, i) => ({ ...l, module: m, index: i + 1, of: m.lessons.length })));
const LESSONS = C.lessons;
const playable = FLAT.filter((l) => LESSONS[l.id]);
const nextLessonOf = (id) => { const i = playable.findIndex((l) => l.id === id); return playable[i + 1] || null; };
const CHAPTER = {
  setup: 'sand', problem: 'red', technique: 'blue', solution: 'green', tradeoff: 'amber', insight: 'violet', recap: 'ink', case: 'rose',
  overview: 'sand', component: 'blue', flow: 'violet', data: 'teal', integration: 'sand', failure: 'red', decision: 'amber', risk: 'rose', proposal: 'green',
  context: 'sand', motivation: 'red', alternative: 'violet', consequence: 'blue', incident: 'red', migration: 'teal', milestone: 'green', learning: 'violet',
  ...Object.fromEntries(Object.entries(META.chapters || {}).map(([k, v]) => [k, v.tone || 'blue'])),
};
for (const [k, v] of Object.entries(META.chapters || {})) if (v.label) S[k] = v.label;
const CALLOUT_ICON = { warn: 'alert', tip: 'lightbulb', insight: 'sparkles', next: 'arrow-right' };

/* ───────────── metrics ───────────── */
const BUILTIN_METRICS = {
  latency: { label: 'Latency', icon: 'timer', format: 'ms', good: 200, warn: 800 },
  p50: { label: 'p50 latency', icon: 'timer', format: 'ms', good: 250, warn: 800 },
  p99: { label: 'p99 latency', icon: 'timer', format: 'ms', good: 400, warn: 1200 },
  throughput: { label: 'Throughput', icon: 'activity', format: 'rps' },
  errors: { label: 'Errors', icon: 'alert', format: 'percent', good: 0.5, warn: 2 },
  cost: { label: 'Cost / month', icon: 'wallet', format: 'money' },
  servers: { label: 'Servers', icon: 'server', format: 'number' },
  uptime: { label: 'Uptime', icon: 'shield-check', format: 'percent', higher: true, good: 99.9, warn: 99 },
  util: { label: 'Utilization', icon: 'gauge', format: 'percent', good: 60, warn: 85 },
  hitRate: { label: 'Cache hit rate', icon: 'zap', format: 'percent', higher: true, good: 80, warn: 50 },
  queue: { label: 'Queue depth', icon: 'list', format: 'number', good: 100, warn: 1000 },
};
for (const [k, v] of Object.entries(S.metricLabels || {})) if (BUILTIN_METRICS[k]) BUILTIN_METRICS[k].label = v;
const MDEF = { ...BUILTIN_METRICS, ...(C.metricDefs || {}) };
const fmtMs = (v) => (v >= 1000 ? `${nf(v / 1000, { minimumFractionDigits: 1, maximumFractionDigits: 1 })} s` : `${nf(Math.round(v))} ms`);
const fmtBytes = (v) => { const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; } return `${nf(v, { maximumFractionDigits: v < 10 ? 1 : 0 })} ${u[i]}`; };
function fmtMetric(def, v) {
  if (v == null) return '—';
  if (typeof v === 'string') return v;
  switch (def.format) {
    case 'ms': return fmtMs(v);
    case 'percent': return `${nf(v, { maximumFractionDigits: v < 10 && v % 1 ? 2 : 1 })}%`;
    case 'rps': return `${nf(Math.round(v))} req/s`;
    case 'money': return new Intl.NumberFormat(LOCALE, { style: 'currency', currency: META.currency || 'USD', maximumFractionDigits: 0 }).format(v);
    case 'bytes': return fmtBytes(v);
    case 'x': return `${nf(v, { maximumFractionDigits: 1 })}×`;
    default: return def.unit ? `${nf(v, { maximumFractionDigits: 2 })} ${def.unit}` : nf(v, { maximumFractionDigits: 2 });
  }
}
function levelOf(def, v) {
  if (v == null) return 'none';
  if (typeof v === 'string') return def.levels?.[v] || 'none';
  if (def.good == null) return 'none';
  return def.higher ? (v >= def.good ? 'good' : v >= (def.warn ?? -Infinity) ? 'warn' : 'bad') : v <= def.good ? 'good' : v <= (def.warn ?? Infinity) ? 'warn' : 'bad';
}

/* ───────────── state ───────────── */
const X = {
  lessonId: null, step: null, metrics: {},
  done: new Set(store.get('done', [])), seen: store.get('seen', {}),
  open: new Set(), speak: store.get('speak', false),
};
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ───────────── shell ───────────── */
const brand = META.brand || { name: META.title || 'Course' };
const brandName = (() => {
  const n = esc(brand.name || META.title), h = brand.highlight;
  return h && n.includes(esc(h)) ? n.replace(esc(h), `<span>${esc(h)}</span>`) : n;
})();
const logo = META.logo || `<svg class="logo" width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
  <path d="M5 21.5 16 27l11-5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>
  <path d="M5 16.5 16 22l11-5.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" opacity=".55"/>
  <path d="M16 5 27 10.5 16 16 5 10.5Z" fill="#fcd4ad" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
  <path d="M16 16v-3.2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`;
const tabs = META.tabs || [];
const credit = META.credit ? `<a class="credit" href="${esc(META.credit.url || '#')}" target="_blank" rel="noopener"><span class="credit__icon">${I(META.credit.icon || 'user', { size: 13, stroke: 2.2 })}</span><span class="credit__text"><small>${esc(META.credit.small || '')}</small><b>${esc(META.credit.label)}</b></span></a>` : '';
const navHTML = (cls) => tabs.map((tb, i) => `<button class="nav__item ${tb.active ? 'btn-pop is-active' : ''} ${cls}" type="button" data-tab="${i}">${I(tb.icon || 'book-open', { size: 17 })}<span>${esc(tb.label)}</span></button>`).join('');
const mod = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K';

document.querySelector('#app').innerHTML = `
<div class="window">
  <header class="topbar">
    <button class="icon-btn menu-btn" id="menu-btn" type="button" aria-label="${t('menu')}" aria-expanded="false">${I('menu', { size: 19, stroke: 2.2 })}</button>
    <a class="brand" href="#/" aria-label="${esc(META.title)}">${logo}<span class="brand__name">${brandName}</span></a>
    <nav class="nav">${navHTML('')}</nav>
    <button class="search" id="search-open" type="button" aria-label="${t('search')}">${I('search', { size: 16, stroke: 2 })}<span class="search__hint">${t('search')}</span><kbd>${mod}</kbd></button>
    <button class="icon-btn search-btn" id="search-open-2" type="button" aria-label="${t('search')}">${I('search', { size: 18, stroke: 2.2 })}</button>
    <button class="icon-btn theme-btn" id="theme-btn" type="button" aria-label="${t('theme')}"></button>
    ${credit}
  </header>
  <div class="body">
    <aside class="sidebar" id="sidebar" aria-label="${t('course')}">
      ${tabs.length ? `<nav class="drawer-nav">${navHTML('')}</nav>` : ''}
      <div class="tree-root">
        <svg width="22" height="18" viewBox="0 0 20 16" aria-hidden="true"><path d="M1 3a2 2 0 0 1 2-2h4.3l2 2.2H17a2 2 0 0 1 2 2V13a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2Z" fill="currentColor"/></svg>
        <span>${t('course')}</span><span class="tree-root__meta">${t('lessons', { n: playable.length })}</span>
        <button class="icon-btn drawer-close" id="drawer-close" type="button" aria-label="${t('close')}">${I('x', { size: 18, stroke: 2.2 })}</button>
      </div>
      <nav class="course" id="course"></nav>
      <section class="card progress" id="progress"></section>
    </aside>
    <div class="drawer-backdrop" id="drawer-backdrop"></div>
    <main class="sheet">
      <div class="lesson-head" id="head"></div>
      <section class="card stage" id="stage">
        <div class="stage__hud" id="hud"></div>
        <div class="stage__tools">
          <button class="tool tool--fit" id="fit" title="${t('fit')} (0)" hidden>${I('zoom-out', { size: 15, stroke: 2 })}<span>${t('fit')}</span></button>
          <button class="tool" id="replay" title="${t('replay')} (R)">${I('rotate-ccw', { size: 15, stroke: 2 })}<span>${t('replay')}</span></button>
          <button class="tool" id="pause" title="${t('pause')} (Space)"></button>
          <button class="tool tool--expand" id="expand" title="${t('full')}" aria-label="${t('full')}">${I('maximize-2', { size: 15, stroke: 2 })}</button>
        </div>
        <div class="stage__canvas" id="canvas"></div>
        <div class="stage__legend" id="legend"></div>
      </section>
      <section class="card timeline" id="timeline"></section>
    </main>
    <aside class="rail">
      <section class="card guide" id="guide"></section>
      <section class="card goals" id="goals"></section>
    </aside>
      <div class="inspect" id="inspect" hidden>
        <div class="inspect__box" role="dialog" aria-modal="true" aria-labelledby="inspect-title">
          <header class="inspect__head">
            <span class="inspect__crumb">${I('scan', { size: 15, stroke: 2.2 })}<b id="inspect-of"></b><span>/</span>${t('inside')}</span>
            <h3 class="inspect__title" id="inspect-title"></h3>
            <button class="icon-btn" id="inspect-close" type="button" aria-label="${t('close')} (Esc)">${I('x', { size: 17, stroke: 2.2 })}</button>
          </header>
          <div class="inspect__body" id="inspect-body"></div>
        </div>
      </div>

  </div>
  <nav class="mobile-nav" id="mobile-nav"></nav>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <div class="palette" id="palette" hidden>
    <div class="palette__box card" role="dialog" aria-modal="true" aria-label="${t('search')}">
      <label class="palette__field">${I('search', { size: 17, stroke: 2 })}<input id="palette-input" type="search" autocomplete="off" placeholder="${t('search')}"/><kbd>Esc</kbd></label>
      <ul class="palette__list" id="palette-list" role="listbox"></ul>
    </div>
  </div>
</div>`;

const stage = new Stage($('#canvas'), { reducedMotion: reduced });
stage.onCards = (show) => document.documentElement.classList.toggle('cards-inline', !show);
stage.onView = (z) => { $('#fit').hidden = !z; };
stage.onSwipe = (dir) => go(X.lessonId, X.step + dir);
function syncHud() {
  const hud = $('#hud'), canvas = $('#canvas'), tools = $('.stage__tools');
  const stack = document.documentElement.dataset.layout === 'stack', stageEl = $('#stage');
  // if the metric chips need a second row, drop the tool labels (icons only) and try again
  stageEl.classList.remove('tools-compact');
  hud.style.insetInlineEnd = stack ? '' : `${tools.offsetWidth + 24}px`;
  if (!stack && hud.offsetHeight > 56) { stageEl.classList.add('tools-compact'); hud.style.insetInlineEnd = `${tools.offsetWidth + 24}px`; }
  canvas.style.top = stack ? '' : `${Math.max(58, hud.offsetTop + hud.offsetHeight + 10)}px`;
  const legend = $('#legend'); // a wrapped legend pushes the canvas up instead of sitting under docked cards
  canvas.style.bottom = stack ? '' : `${Math.max(34, legend.offsetHeight + 18)}px`;
}
new ResizeObserver(syncHud).observe($('#hud'));
new ResizeObserver(syncHud).observe($('#legend'));
// Phones: size the stage to the lesson's widest scene so the diagram fills the width instead of floating in empty space.
function fitStageHeight() {
  const el = $('#stage'), L = LESSONS[X.lessonId];
  if (document.documentElement.dataset.layout !== 'stack' || el.classList.contains('is-full') || !L) { el.style.height = ''; return; }
  let aspect = 0.45;
  for (const s of L.steps) { const b = stage.plans.get(s.scene)?.bounds; if (b) aspect = Math.max(aspect, (b[3] - b[1]) / Math.max(1, b[2] - b[0])); }
  const w = el.clientWidth - 12, want = Math.round(w * aspect * 1.08 + 64 + 46);
  el.style.height = `${Math.max(300, Math.min(want, Math.round(innerHeight * 0.66)))}px`;
}

/* ───────────── layout & theme ───────────── */
function fitWindow() {
  const w = innerWidth, h = innerHeight;
  const layout = w >= 1200 && h >= 560 ? 'desktop' : w >= 960 && h >= 600 ? 'tablet' : 'stack';
  if (document.documentElement.dataset.layout !== layout) document.documentElement.dataset.layout = layout;
}
addEventListener('resize', () => { fitWindow(); syncHud(); fitStageHeight(); }); fitWindow();
function setTheme(theme) {
  document.documentElement.dataset.theme = theme;
  store.set('theme', theme);
  $('#theme-btn').innerHTML = I(theme === 'dark' ? 'sun' : 'moon', { size: 17, stroke: 2 });
  const m = document.querySelector('meta[name="theme-color"]'); if (m) m.content = theme === 'dark' ? '#211e1a' : '#f4ebe0';
  stage.retheme(); renderInlineCard();
  if (typeof inspect !== 'undefined' && inspect) {
    inspect.stage?.retheme();
    const fr = $('#inspect-body iframe');
    if (fr) { if (inspect.data.htmlDark) fr.srcdoc = figureDoc(inspect.data); else fr.contentWindow?.postMessage({ isx: 'theme', dark: theme === 'dark' }, '*'); }
  }
}
$('#theme-btn').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
setTheme(document.documentElement.dataset.theme || 'light');

/* ───────────── sidebar ───────────── */
const folder = (c) => `<svg class="folder folder--${c}" width="20" height="16" viewBox="0 0 20 16" aria-hidden="true"><path d="M1.2 3.2A2 2 0 0 1 3.2 1.2h4.1l2 2.2h7.5a2 2 0 0 1 2 2v8.4a2 2 0 0 1-2 2H3.2a2 2 0 0 1-2-2Z"/><path class="folder__lip" d="M1.2 6.2h17.6"/></svg>`;
const mark = (id) => !DOCS && X.done.has(id) ? I('circle-check', { size: 16, stroke: 2, cls: 'lesson__mark lesson__mark--done' }) : I(LESSONS[id] ? 'file' : 'lock', { size: 15, stroke: 1.5, cls: 'lesson__mark' });
function renderCourse() {
  $('#course').innerHTML = MODULES.map((m) => `
    <section class="mod ${X.open.has(m.id) ? 'is-open' : ''}" data-mod="${m.id}">
      <button class="mod__head" data-mod="${m.id}" aria-expanded="${X.open.has(m.id)}">
        ${I('chevron-right', { size: 15, stroke: 2.2, cls: 'mod__chev' })}${folder(m.color || 'sand')}
        <span class="mod__title">${esc(m.num ? `${m.num}. ` : '')}${esc(m.title)}</span>
        <span class="mod__count">${DOCS ? m.lessons.length : `${m.lessons.filter((l) => X.done.has(l.id)).length}/${m.lessons.length}`}</span>
      </button>
      <div class="mod__body"><div class="mod__clip"><ul class="mod__lessons">
        ${m.lessons.map((l) => `<li class="lesson ${LESSONS[l.id] ? '' : 'is-soon'} ${l.id === X.lessonId ? 'is-current' : ''}" data-lesson="${l.id}">
          <a href="${LESSONS[l.id] ? `#/${l.id}/1` : '#'}" data-lesson="${l.id}"><span class="lesson__markbox">${mark(l.id)}</span><span class="lesson__title">${esc(l.title)}</span>${LESSONS[l.id] ? '' : `<span class="soon">${t('soon')}</span>`}</a>
        </li>`).join('')}
      </ul></div></div>
    </section>`).join('');
  $('#progress').hidden = DOCS;
  const done = playable.filter((l) => X.done.has(l.id)).length, pct = playable.length ? Math.round((done / playable.length) * 100) : 0;
  $('#progress').innerHTML = `<div class="progress__head"><span class="eyebrow">${t('progress')}</span><span class="progress__pct">${done} / ${playable.length}</span></div>
    <div class="bar"><span style="width:${pct}%"></span></div>`;
}
$('#course').addEventListener('click', (ev) => {
  const head = ev.target.closest('.mod__head');
  if (head) { const id = head.dataset.mod; X.open.has(id) ? X.open.delete(id) : X.open.add(id); renderCourse(); return; }
  const a = ev.target.closest('a[data-lesson]');
  if (a && !LESSONS[a.dataset.lesson]) { ev.preventDefault(); toast(t('soonToast', { title: FLAT.find((l) => l.id === a.dataset.lesson).title }), 'clock'); return; }
  if (a) closeDrawer();
});
const openDrawer = () => { document.documentElement.classList.add('drawer-open'); $('#menu-btn').setAttribute('aria-expanded', 'true'); };
const closeDrawer = () => { document.documentElement.classList.remove('drawer-open'); $('#menu-btn').setAttribute('aria-expanded', 'false'); };
$('#menu-btn').onclick = openDrawer; $('#drawer-close').onclick = closeDrawer; $('#drawer-backdrop').onclick = closeDrawer;
document.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => {
  const tb = tabs[+b.dataset.tab];
  if (tb.href) location.href = tb.href; else if (!tb.active) toast(t('soonToast', { title: tb.label }), tb.icon || 'sparkles');
}));

/* ───────────── lesson chrome ───────────── */
function renderHead(L, info) {
  $('#head').innerHTML = `
    <div class="crumb">${esc(info.module.num ? `${info.module.num}. ` : '')}${esc(info.module.title)}<span>/</span>${t('lessonOf', { i: info.index, n: info.of })}</div>
    <div class="lesson-head__row">
      <h1 class="title">${esc(L.title)}</h1>
      <div class="tags">
        ${L.minutes ? `<span class="tag tag--sand">${I('clock', { size: 13, stroke: 2.2 })}${t('min', { n: L.minutes })}</span>` : ''}
        ${L.level ? `<span class="tag tag--mint">${I('chart-column', { size: 13, stroke: 2.2 })}${t(L.level)}</span>` : ''}
        ${L.badge ? `<span class="tag tag--mint">${I(L.badge.icon || 'tag', { size: 13, stroke: 2.2 })}${esc(L.badge.text)}</span>` : ''}
        <span class="tag tag--violet">${I('list-checks', { size: 13, stroke: 2.2 })}${t('steps', { n: L.steps.length })}</span>
      </div>
    </div>
    ${L.summary ? `<p class="subtitle">${esc(L.summary)}</p>` : ''}`;
}
function renderLegend(L) {
  const items = (L.legend || ['req', 'res']).map((x) => {
    const [kind, label] = Array.isArray(x) ? x : [x, (C.legendDefs || {})[x] || t(x)];
    const lg = kind === 'fail' ? `<i class="lg lg--fail">×</i>` : `<i class="lg lg--${kind}"></i>`;
    return `<span>${lg}${esc(label)}</span>`;
  });
  $('#legend').innerHTML = items.join('');
}
function renderTimeline(L, step) {
  const n = L.steps.length;
  $('#timeline').style.setProperty('--n', n);
  $('#timeline').innerHTML = `
    <div class="timeline__head"><span class="eyebrow">${t('inThisLesson')}</span><span class="timeline__count">${t('stepCount', { n: step + 1, total: n })}</span></div>
    <div class="timeline__track">
      <div class="timeline__rail"><span style="width:${n > 1 ? (step / (n - 1)) * 100 : 0}%"></span></div>
      <ol class="timeline__steps">${L.steps.map((s, i) => `<li class="${i < step ? 'is-done' : ''} ${i === step ? 'is-current' : ''}"><button type="button" data-step="${i}" aria-label="${esc(s.title)}"><span class="timeline__dot">${i + 1}</span><span class="timeline__label">${esc(s.short || '')}${s.date ? `<small>${esc(s.date)}</small>` : ''}</span></button></li>`).join('')}</ol>
    </div>`;
}
$('#timeline').addEventListener('click', (ev) => { const b = ev.target.closest('[data-step]'); if (b) go(X.lessonId, +b.dataset.step); });
function renderGoals(L, step) {
  const goals = L.goals || [];
  $('#goals').hidden = !goals.length;
  $('#goals').innerHTML = `<div class="eyebrow">${t('youLearn')}</div><ul>${goals.map((g) => `<li class="${step >= g.step ? 'is-hit' : ''}"><span class="check ${step >= g.step ? 'is-on' : ''}">${I('check', { size: 11, stroke: 3 })}</span>${esc(g.text)}</li>`).join('')}</ul>`;
}
function renderHud(L) {
  $('#hud').innerHTML = (L.metrics || []).map((k) => {
    const d = MDEF[k] || { label: k, icon: 'activity' };
    return `<div class="chip" data-k="${k}"><span class="chip__label">${I(d.icon || 'activity', { size: 12, stroke: 2 })}${esc(d.label)}</span><span class="chip__value">–</span></div>`;
  }).join('');
  X.metrics = {};
}
function updateHud(L, values, animate) {
  for (const k of L.metrics || []) {
    const d = MDEF[k] || {}, chip = document.querySelector(`.chip[data-k="${k}"]`); if (!chip) continue;
    const val = chip.querySelector('.chip__value'), v = values?.[k] ?? null, prev = X.metrics[k];
    chip.dataset.level = levelOf(d, v); X.metrics[k] = v;
    const changed = prev !== undefined && prev !== v;
    if (changed && animate) { chip.classList.remove('is-changed'); void chip.offsetWidth; chip.classList.add('is-changed'); }
    const w0 = chip.offsetWidth; chip.style.width = ''; val.textContent = fmtMetric(d, v); const w1 = chip.offsetWidth;
    const count = animate && typeof prev === 'number' && typeof v === 'number' && prev !== v && !reduced;
    if (!animate || (!count && w0 === w1)) { chip.anim = null; continue; }
    if (count) val.textContent = fmtMetric(d, prev); else if (changed) { val.classList.remove('is-swap'); void val.offsetWidth; val.classList.add('is-swap'); }
    chip.style.width = `${w0}px`;
    const token = (chip.anim = {}), t0 = performance.now(), dur = count ? 900 : 480;
    const run = (now) => {
      if (chip.anim !== token) return;
      const p = Math.min(1, (now - t0) / dur), e = 1 - (1 - p) ** 3;
      if (count) val.textContent = fmtMetric(d, Number.isInteger(prev) && Number.isInteger(v) ? Math.round(prev + (v - prev) * e) : prev + (v - prev) * e);
      chip.style.width = `${w0 + (w1 - w0) * e}px`;
      if (p < 1) requestAnimationFrame(run); else { chip.style.width = ''; val.textContent = fmtMetric(d, v); }
    };
    requestAnimationFrame(run);
  }
}
const changeLine = (s) => {
  const kind = s.startsWith('+') ? 'add' : s.startsWith('-') || s.startsWith('−') ? 'del' : 'mod';
  return `<li class="chg chg--${kind}"><b>${{ add: '+', del: '−', mod: '~' }[kind]}</b><span>${s.replace(/^[+~\-−]\s?/, '')}</span></li>`;
};
const BLOCK = /^<(p|ul|ol|table|div|figure|pre|h\d|blockquote)\b/i;
function inlineCard(step) {
  const p = Object.values(step.scene.entities || {}).find((e) => e.type === 'panel');
  if (!p) return '';
  const r = renderPanel(withDefaults(p));
  return `<figure class="guide__card"><svg viewBox="-2 -2 ${r.size.w + 6} ${r.size.h + 8}" width="${r.size.w + 6}" role="img" aria-label="${esc(p.title)}">${themed(r.over)}</svg></figure>`;
}
const SOURCE_ICON = { adr: 'file-text', rfc: 'scroll', session: 'bot', commit: 'git-commit-horizontal', pr: 'git-pull-request', issue: 'bug', incident: 'alert', postmortem: 'alert', doc: 'book-open', chat: 'message-circle', meeting: 'users', metric: 'activity', link: 'link' };
const STATUS_TONE = { accepted: 'green', aceita: 'green', proposed: 'blue', proposta: 'blue', superseded: 'amber', 'substituída': 'amber', rejected: 'red', rejeitada: 'red', deprecated: 'gray', obsoleta: 'gray' };
function decisionCard(d) {
  if (!d) return '';
  const row = (label, html) => (html ? `<div class="adr__row"><span class="adr__k">${esc(label)}</span><div class="adr__v">${html}</div></div>` : '');
  const alts = (d.alternatives || []).map((a) => typeof a === 'string' ? `<li>${a}</li>` : `<li><b>${esc(a.name)}</b>${a.why ? ` — ${a.why}` : ''}</li>`).join('');
  const cons = (d.consequences || []).map(changeLine).join('');
  const status = d.status ? `<span class="adr__status adr__status--${STATUS_TONE[d.status] || 'gray'}">${esc(S[d.status] || d.status)}</span>` : '';
  return `<section class="adr">
    <header class="adr__head">${I('scale', { size: 14, stroke: 2 })}<b>${esc(d.id || t('decision'))}</b>${d.date ? `<span class="adr__date">${esc(d.date)}</span>` : ''}${status}</header>
    ${row(t('context'), d.context)}${row(t('decision'), d.decision)}
    ${alts ? row(t('alternatives'), `<ul class="adr__alts">${alts}</ul>`) : ''}
    ${cons ? row(t('consequences'), `<ul class="adr__cons">${cons}</ul>`) : ''}
  </section>`;
}
function sourcesList(list) {
  if (!list?.length) return '';
  return `<div class="sources"><div class="eyebrow">${t('sources')}</div><ul>${list.map((x) => {
    const src = typeof x === 'string' ? { label: x } : x, ic = I(SOURCE_ICON[src.kind] || 'link', { size: 13, stroke: 2 });
    const inner = `${ic}<span>${esc(src.label)}</span>${src.note ? `<small>${esc(src.note)}</small>` : ''}`;
    return `<li>${src.url ? `<a href="${esc(src.url)}" target="_blank" rel="noopener">${inner}</a>` : `<span class="sources__item">${inner}</span>`}</li>`;
  }).join('')}</ul></div>`;
}
function renderInlineCard() {
  const f = $('#guide .guide__card'), L = LESSONS[X.lessonId];
  if (f && L) f.outerHTML = inlineCard(L.steps[X.step]);
}
function renderGuide(L, i, dir) {
  const st = L.steps[i], n = L.steps.length, last = i === n - 1, nl = nextLessonOf(L.id);
  const label = last ? (nl ? `${t('nextLesson')}: ${nl.title}` : t('finishCourse')) : t('next', { title: L.steps[i + 1].short || L.steps[i + 1].title });
  const ch = st.chapter || 'technique';
  const glossary = C.glossary || {};
  const body = (st.body || []).map((p) => (BLOCK.test(p) ? p : `<p>${p}</p>`)).join('')
    .replace(/<span class="term">([^<]+)<\/span>/g, (m, term) => { const d = glossary[term] || glossary[term.toLowerCase()]; return d ? `<span class="term" tabindex="0" data-tip="${esc(d)}">${term}</span>` : m; });
  const callout = st.callout ? `<div class="callout callout--${st.callout.kind || 'insight'}"><div class="callout__icon">${I(CALLOUT_ICON[st.callout.kind] || 'sparkles', { size: 16, stroke: 2 })}</div><div><div class="callout__title">${esc(st.callout.title || t(st.callout.kind === 'next' ? 'next_' : st.callout.kind || 'insight'))}</div><p>${st.callout.text}</p></div></div>` : '';
  const changes = st.changes?.length ? `<div class="changes"><div class="eyebrow">${t('whatChanged')}</div><ul>${st.changes.map(changeLine).join('')}</ul></div>` : '';
  const speakBtn = 'speechSynthesis' in window ? `<button class="speak ${X.speak ? 'is-on' : ''}" id="speak" type="button" aria-pressed="${X.speak}" title="${X.speak ? t('stopReading') : t('readAloud')}">${I(X.speak ? 'volume-2' : 'mic', { size: 14, stroke: 2 })}</button>` : '';
  $('#guide').innerHTML = `
    <div class="guide__meta"><span class="eyebrow">${t('stepOf', { n: i + 1, total: n })}${st.date ? `<span class="guide__date">${I('calendar', { size: 12, stroke: 2 })}${esc(st.date)}</span>` : ''}</span><div class="guide__meta-end">${speakBtn}<span class="chapter chapter--${CHAPTER[ch] || 'blue'}">${esc(t(ch))}</span></div></div>
    <div class="guide__content" style="--slide:${dir * 36}px">
      <h2 class="guide__title">${st.title}</h2>
      <div class="guide__body">${body}</div>
      ${decisionCard(st.decision)}${inlineCard(st)}${callout}${changes}${insideList(st)}${sourcesList(st.sources)}
    </div>
    <div class="guide__nav">
      <button class="btn-ghost" id="back" type="button" ${i === 0 ? 'disabled' : ''}>${I('arrow-left', { size: 15, stroke: 2.2 })}${t('back')}</button>
      <button class="btn-pop btn-next" id="next" type="button"><span class="btn-next__label">${esc(label)}</span>${I(last && !nl ? 'check' : 'arrow-right', { size: 15, stroke: 2.2 })}</button>
    </div>
    <div class="guide__hint">${I('keyboard', { size: 14, stroke: 1.8 })}<span>${t('hint')}</span></div>`;
  const content = $('#guide .guide__content');
  if (dir) requestAnimationFrame(() => content.classList.add('is-in')); else content.classList.add('is-in', 'no-slide');
  $('#back').onclick = () => go(L.id, i - 1);
  $('#next').onclick = () => advance();
  const sp = $('#speak'); if (sp) sp.onclick = () => { X.speak = !X.speak; store.set('speak', X.speak); X.speak ? speakStep() : speechSynthesis.cancel(); renderGuide(L, i, 0); };
  $('#mobile-nav').innerHTML = `<button class="btn-ghost" type="button" ${i === 0 ? 'disabled' : ''} data-go="-1">${I('arrow-left', { size: 15, stroke: 2.2 })}${t('back')}</button>
    <button class="btn-pop btn-next" type="button" data-go="1"><span class="btn-next__label">${esc(label)}</span>${I(last && !nl ? 'check' : 'arrow-right', { size: 15, stroke: 2.2 })}</button>`;
}
$('#mobile-nav').addEventListener('click', (ev) => { const b = ev.target.closest('[data-go]'); if (!b) return; +b.dataset.go < 0 ? go(X.lessonId, X.step - 1) : advance(); });
function advance() {
  const L = LESSONS[X.lessonId];
  if (X.step < L.steps.length - 1) return go(L.id, X.step + 1);
  const nl = nextLessonOf(L.id);
  if (nl) go(nl.id, 0); else { toast(t('courseDone'), 'award'); }
}

/* ───────────── read aloud ───────────── */
function speakStep() {
  if (!X.speak || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const g = $('#guide .guide__content'); if (!g) return;
  const text = [...g.querySelectorAll('.guide__title, .guide__body p, .guide__body li, .adr__v, .callout p')].map((n) => n.textContent).join('. ');
  const u = new SpeechSynthesisUtterance(text); u.lang = LOCALE; u.rate = 1.02;
  const v = speechSynthesis.getVoices().find((x) => x.lang.replace('_', '-').startsWith(LOCALE.split('-')[0])); if (v) u.voice = v;
  speechSynthesis.speak(u);
}

/* ───────────── toast ───────────── */
let toastTimer = 0;
function toast(msg, icon = 'sparkles') {
  const el = $('#toast'); el.innerHTML = `<span class="toast__icon">${I(icon, { size: 16, stroke: 2 })}</span><b class="toast__text">${esc(msg)}</b>`;
  el.classList.remove('is-on'); void el.offsetWidth; el.classList.add('is-on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('is-on'), 2800);
}

/* ───────────── routing ───────────── */
function go(lessonId, step) {
  const L = LESSONS[lessonId]; if (!L) return;
  step = Math.max(0, Math.min(L.steps.length - 1, step));
  location.hash = `#/${lessonId}/${step + 1}`;
}
function parseHash() {
  const m = /^#\/([\w-]+)\/(\d+)(?:\/([\w-]+))?$/.exec(location.hash); // #/lesson/step[/entity-with-inside]
  if (m && LESSONS[m[1]]) return { lessonId: m[1], step: Math.max(0, Math.min(LESSONS[m[1]].steps.length - 1, m[2] - 1)), open: m[3] || null };
  const last = store.get('last', null);
  if (last && LESSONS[last.lessonId]) return last;
  return { lessonId: playable[0].id, step: 0 };
}
function route() {
  closeInside(true);
  const { lessonId, step, open } = parseHash();
  const L = LESSONS[lessonId], info = FLAT.find((l) => l.id === lessonId), fresh = lessonId !== X.lessonId, prev = X.step;
  X.lessonId = lessonId; X.step = step; store.set('last', { lessonId, step });
  X.seen[lessonId] = Math.max(X.seen[lessonId] ?? -1, step); store.set('seen', X.seen);
  if (!DOCS && step === L.steps.length - 1 && !X.done.has(lessonId)) { X.done.add(lessonId); store.set('done', [...X.done]); setTimeout(() => toast(t('done'), 'circle-check'), 900); }
  if (fresh) {
    X.open.add(info.module.id);
    renderHead(L, info); renderLegend(L); renderHud(L);
    for (const s of ['#head', '#legend', '#hud', '#timeline', '#goals']) { const n = $(s); n.classList.remove('is-fresh'); void n.offsetWidth; n.classList.add('is-fresh'); }
    stage.clear(); stage.frame(L.steps.map((s) => s.scene)); fitStageHeight(); stage.goTo(L.steps[step].scene);
  } else if (step !== prev) stage.goTo(L.steps[step].scene);
  renderCourse(); renderTimeline(L, step); renderGoals(L, step);
  const dir = fresh || prev == null ? 0 : Math.sign(step - prev);
  renderGuide(L, step, dir);
  updateHud(L, L.steps[step].metrics, !fresh);
  document.title = `${L.title} · ${META.title || brand.name}`;
  speakStep();
  if (open) scheduleInsideOpen(() => { const e = stage.ents.get(open)?.cur; if (e?.inside) openInside(open, e); }, reduced ? 0 : 900);
}
addEventListener('hashchange', route);

/* ───────────── tools & keys ───────────── */
function replay() {
  const L = LESSONS[X.lessonId], i = X.step;
  stage.clear(); stage.frame(L.steps.map((s) => s.scene));
  if (i > 0) stage.goTo(L.steps[i - 1].scene, { instant: true });
  stage.goTo(L.steps[i].scene);
}
function syncPause() { $('#pause').innerHTML = `${I(stage.paused ? 'play' : 'pause', { size: 15, stroke: 2 })}<span>${stage.paused ? t('play') : t('pause')}</span>`; $('#pause').classList.toggle('is-on', stage.paused); }
const togglePause = () => { stage.paused = !stage.paused; syncPause(); };
$('#replay').onclick = replay; $('#pause').onclick = togglePause; $('#fit').onclick = () => stage.fit(); syncPause();
$('#expand').onclick = () => {
  const on = $('#stage').classList.toggle('is-full'), button = $('#expand');
  document.documentElement.classList.toggle('stage-full', on);
  button.setAttribute('aria-pressed', String(on));
  button.innerHTML = I(on ? 'minimize-2' : 'maximize-2', { size: 15, stroke: 2 });
  fitStageHeight();
};
addEventListener('keydown', (ev) => {
  if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); openPalette(); return; }
  if (!$('#palette').hidden || ev.target.closest('input, textarea')) return;
  if (ev.key === 'Escape' && insideOpenTimer !== null && !inspect) { closeInside(); return; }
  if (inspect) {
    if (ev.key === 'Escape') closeInside();
    else if (inspect.stage && ev.key === 'ArrowRight') { ev.preventDefault(); insideGo(inspect.step + 1); }
    else if (inspect.stage && ev.key === 'ArrowLeft') { ev.preventDefault(); insideGo(inspect.step - 1); }
    return;
  }
  if (ev.key === 'Escape') { if ($('#stage').classList.contains('is-full')) $('#expand').click(); closeDrawer(); return; }
  if (ev.key === '/') { ev.preventDefault(); openPalette(); return; }
  if (ev.key === 'ArrowRight') { ev.preventDefault(); X.step < LESSONS[X.lessonId].steps.length - 1 ? go(X.lessonId, X.step + 1) : advance(); }
  else if (ev.key === 'ArrowLeft') { ev.preventDefault(); go(X.lessonId, X.step - 1); }
  else if (ev.key === 'r' || ev.key === 'R') replay();
  else if (ev.key === '0') stage.fit();
  else if (ev.key === ' ') { ev.preventDefault(); togglePause(); }
});

/* ───────────── inside: drill-down into an entity ───────────── */
const INS = C.insides || {};
var inspect = null; // { data, stage?, step, trail }
var opener = null; // id of the stage box whose inside is open (focus returns to it)
let insideOpenTimer = null;
function scheduleInsideOpen(open, delay) {
  clearTimeout(insideOpenTimer);
  const hash = location.hash;
  insideOpenTimer = setTimeout(() => {
    insideOpenTimer = null;
    if (location.hash === hash) open();
  }, delay);
}
const entLabel = (e) => (Array.isArray(e?.label) ? e.label.join(' ') : e?.label) || '';
function insideList(st) {
  const list = Object.entries(st.scene.entities || {}).filter(([, e]) => e.inside && INS[e.inside]);
  if (!list.length) return '';
  return `<div class="inside-list"><div class="eyebrow">${t('seeInside')}</div><div>${list.map(([id, e]) => `<button class="inside-chip" type="button" data-inspect="${id}">${I('zoom-in', { size: 13, stroke: 2.4 })}${esc(INS[e.inside].title || entLabel(e) || id)}</button>`).join('')}</div></div>`;
}
$('#guide').addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-inspect]'); if (!b) return;
  const id = b.dataset.inspect, cur = stage.ents.get(id)?.cur || LESSONS[X.lessonId].steps[X.step].scene.entities[id];
  openInside(id, cur);
});
function openInside(id, ent, nested = false) {
  const data = INS[ent?.inside]; if (!data) return;
  const trail = nested && inspect ? [...inspect.trail, entLabel(ent) || id] : [entLabel(ent) || id];
  if (inspect) { inspect.stage?.destroy(); inspect = null; }
  if (!nested) {
    opener = id;
    history.replaceState(null, '', `#/${X.lessonId}/${X.step + 1}/${id}`); // shareable: the link reopens this view
    stage.focusOn(id); scheduleInsideOpen(() => showInside(data, trail), reduced ? 0 : 340);
  } else showInside(data, trail);
}
function showInside(data, trail) {
  const box = $('#inspect'), body = $('#inspect-body');
  box.hidden = false; requestAnimationFrame(() => box.classList.add('is-on'));
  stage.suspended = true; // the dialog covers the main stage: no need to animate it underneath
  $('#inspect-of').textContent = trail.join(' / ');
  $('#inspect-title').textContent = data.title || trail.at(-1);
  body.className = `inspect__body inspect__body--${data.kind}`;
  const caption = data.summary ? `<p class="inspect__caption">${data.summary}</p>` : '';
  if (data.kind === 'html' || data.kind === 'svg') { // figures run sandboxed: their ids, CSS and scripts can't touch ours
    body.innerHTML = `<iframe class="inspect__frame" sandbox="allow-scripts" title="${esc(data.title || '')}"${data.height ? ` style="height:${+data.height}px"` : ''}></iframe>${caption}`;
    const fr = body.querySelector('iframe'), view = { data, trail, ready: false };
    fr.addEventListener('load', () => { view.ready = true; }, { once: true }); // srcdoc loaded: what automation waits for
    fr.srcdoc = figureDoc(data);
    inspect = view;
  } else {
    body.innerHTML = `<div class="inspect__stage"><div class="inspect__chips" id="inspect-chips"></div><div class="inspect__canvas" id="inspect-canvas"></div><div class="stage__legend inspect__legend" id="inspect-legend"></div></div><aside class="inspect__text" id="inspect-text"></aside>`;
    const st = new Stage($('#inspect-canvas'), { reducedMotion: reduced });
    st.onSwipe = (d) => insideGo(inspect.step + d);
    st.onInspect = (id, e) => openInside(id, e, true);
    inspect = { data, trail, stage: st, step: -1 };
    $('#inspect-legend').innerHTML = (data.legend || []).map((x) => { const [k, l] = Array.isArray(x) ? x : [x, (C.legendDefs || {})[x] || t(x)]; return `<span>${k === 'fail' ? '<i class="lg lg--fail">×</i>' : `<i class="lg lg--${k}"></i>`}${esc(l)}</span>`; }).join('');
    requestAnimationFrame(() => { if (inspect?.stage !== st) return; st.frame(data.steps.map((x) => x.scene)); insideGo(0); inspect.ready = true; });
  }
  setTimeout(() => $('#inspect-close').focus({ preventScroll: true }), 30);
}
// Embedded figures run in a sandboxed iframe. A small bridge goes in first: it sets data-theme on the
// figure's <html> (and on <body class="iso"> for anatomy-kit pages), follows theme changes sent by
// postMessage without reloading, and hands Esc back to us so the dialog closes from inside the figure.
const FIGURE_BRIDGE = (theme) => `<script>(function(){var d=document.documentElement;function th(k){d.dataset.theme=k;d.style.colorScheme=k;var b=document.body;if(b&&b.classList.contains('iso'))b.dataset.theme=k}th(${JSON.stringify(theme)});addEventListener('DOMContentLoaded',function(){th(d.dataset.theme)});addEventListener('message',function(e){var m=e.data;if(m&&m.isx==='theme')th(m.dark?'dark':'light')});addEventListener('keydown',function(e){if(e.key==='Escape')parent.postMessage({isx:'key',key:e.key},'*')})})()</` + 'script>';
function figureDoc(data) {
  const dark = document.documentElement.dataset.theme === 'dark';
  if (dark && data.htmlDark) return data.htmlDark;
  const html = data.kind === 'svg'
    ? `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%}body{display:grid;place-items:center}svg{width:100%;height:100%}</style>${data.svg}`
    : data.html;
  const tag = FIGURE_BRIDGE(dark ? 'dark' : 'light');
  return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + tag) : tag + html;
}
addEventListener('message', (ev) => {
  const fr = $('#inspect-body iframe');
  if (!fr || ev.source !== fr.contentWindow || ev.data?.isx !== 'key') return;
  if (ev.data.key === 'Escape') closeInside();
});
function insideGo(i) {
  if (!inspect?.stage) return;
  const d = inspect.data, n = d.steps.length;
  i = Math.max(0, Math.min(n - 1, i));
  if (i === inspect.step) return;
  const dir = inspect.step < 0 ? 0 : Math.sign(i - inspect.step);
  inspect.step = i;
  const st = d.steps[i];
  inspect.stage.goTo(st.scene);
  $('#inspect-chips').innerHTML = (d.metrics || []).map((k) => { const def = MDEF[k] || { label: k, icon: 'activity' }, v = st.metrics?.[k] ?? null; return `<span class="mini-chip" data-level="${levelOf(def, v)}">${I(def.icon || 'activity', { size: 11, stroke: 2.2 })}${esc(def.label)}<b>${esc(fmtMetric(def, v))}</b></span>`; }).join('');
  const body = (st.body || []).map((p) => (BLOCK.test(p) ? p : `<p>${p}</p>`)).join('');
  const callout = st.callout ? `<div class="callout callout--${st.callout.kind || 'insight'}"><div class="callout__icon">${I(CALLOUT_ICON[st.callout.kind] || 'sparkles', { size: 16, stroke: 2 })}</div><div><div class="callout__title">${esc(st.callout.title || t(st.callout.kind === 'next' ? 'next_' : st.callout.kind || 'insight'))}</div><p>${st.callout.text}</p></div></div>` : '';
  const changes = st.changes?.length ? `<div class="changes"><div class="eyebrow">${t('whatChanged')}</div><ul>${st.changes.map(changeLine).join('')}</ul></div>` : '';
  const ch = st.chapter;
  $('#inspect-text').innerHTML = `
    <div class="guide__meta"><span class="eyebrow">${t('stepOf', { n: i + 1, total: n })}</span>${ch ? `<span class="chapter chapter--${CHAPTER[ch] || 'blue'}">${esc(t(ch))}</span>` : ''}</div>
    <div class="inspect__content is-in" style="--slide:${dir * 24}px"><h4 class="guide__title">${st.title}</h4><div class="guide__body">${body}</div>${callout}${changes}${insideList(st)}</div>
    ${n > 1 ? `<div class="inspect__nav">
      <button class="btn-ghost" type="button" data-ins="-1" ${i === 0 ? 'disabled' : ''} aria-label="${t('back')}">${I('arrow-left', { size: 15, stroke: 2.2 })}</button>
      <div class="inspect__dots">${d.steps.map((x, k) => `<button type="button" class="${k === i ? 'is-current' : k < i ? 'is-done' : ''}" data-ins-go="${k}" aria-label="${esc(strip(x.title))}"></button>`).join('')}</div>
      <button class="btn-pop" type="button" data-ins="1" ${i === n - 1 ? 'disabled' : ''} aria-label="${t('next', { title: '' })}">${I('arrow-right', { size: 15, stroke: 2.2 })}</button>
    </div>` : ''}`;
}
$('#inspect-body').addEventListener('click', (ev) => {
  const a = ev.target.closest('[data-ins]'), g = ev.target.closest('[data-ins-go]'), c = ev.target.closest('[data-inspect]');
  if (a) insideGo(inspect.step + +a.dataset.ins);
  else if (g) insideGo(+g.dataset.insGo);
  else if (c && inspect?.stage) openInside(c.dataset.inspect, inspect.stage.ents.get(c.dataset.inspect)?.cur, true);
});
function closeInside(instant = false) {
  const pending = insideOpenTimer !== null;
  clearTimeout(insideOpenTimer); insideOpenTimer = null;
  if (!inspect && !pending) return;
  inspect?.stage?.destroy(); inspect = null;
  stage.suspended = false;
  const box = $('#inspect'); box.classList.remove('is-on');
  const done = () => { if (!inspect) { box.hidden = true; $('#inspect-body').innerHTML = ''; } };
  instant ? done() : setTimeout(done, 240);
  stage.setView(null, !instant);
  if (!instant && (opener || parseHash().open)) {
    history.replaceState(null, '', `#/${X.lessonId}/${X.step + 1}`);
    stage.ents.get(opener)?.el.focus?.({ preventScroll: true }); // focus goes back to the box that opened it
  }
  opener = null;
}
$('#inspect-close').onclick = () => closeInside();
$('#inspect').addEventListener('click', (ev) => { if (ev.target === $('#inspect')) closeInside(); });
stage.onInspect = (id, e) => openInside(id, e);
// When the presentation has drill-downs, clicking a box without one says so instead of doing nothing.
stage.onPlainClick = (id, e) => { if (Object.keys(INS).length) toast(t('noInside', { name: entLabel(e) || id }), 'scan'); };

/* ───────────── search palette ───────────── */
const strip = (h) => String(h).replace(/<[^>]+>/g, '');
const INDEX = playable.flatMap((l) => [
  { lessonId: l.id, step: 0, title: LESSONS[l.id].title, sub: `${l.module.title}`, hay: `${LESSONS[l.id].title} ${LESSONS[l.id].summary || ''}`.toLowerCase(), kind: 'lesson' },
  ...LESSONS[l.id].steps.map((s, i) => ({ lessonId: l.id, step: i, title: strip(s.title), sub: `${LESSONS[l.id].title} · ${i + 1}`, hay: `${strip(s.title)} ${(s.body || []).map(strip).join(' ')} ${s.decision ? strip(JSON.stringify(s.decision)) : ''} ${(s.sources || []).map((x) => (typeof x === 'string' ? x : `${x.label} ${x.note || ''}`)).join(' ')} ${s.date || ''}`.toLowerCase(), kind: 'step' })),
]);
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
let palSel = 0, palItems = [];
function renderPalette(q) {
  const words = norm(q.toLowerCase()).split(/\s+/).filter(Boolean);
  palItems = (words.length ? INDEX.filter((x) => words.every((w) => norm(x.hay).includes(w))) : INDEX.filter((x) => x.kind === 'lesson')).slice(0, 12);
  palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
  $('#palette-list').innerHTML = palItems.length ? palItems.map((x, i) => `<li role="option" class="${i === palSel ? 'is-sel' : ''}" data-i="${i}">${I(x.kind === 'lesson' ? 'book-open' : 'file-text', { size: 15, stroke: 2 })}<span><b>${esc(x.title)}</b><small>${esc(x.sub)}</small></span></li>`).join('') : `<li class="is-empty">${t('noResults')}</li>`;
}
function openPalette() { $('#palette').hidden = false; const i = $('#palette-input'); i.value = ''; palSel = 0; renderPalette(''); setTimeout(() => i.focus(), 10); }
const closePalette = () => { $('#palette').hidden = true; };
const choose = (i) => { const x = palItems[i]; if (!x) return; closePalette(); closeDrawer(); go(x.lessonId, x.step); };
$('#search-open').onclick = openPalette; $('#search-open-2').onclick = openPalette;
$('#palette').addEventListener('click', (ev) => { if (ev.target === $('#palette')) closePalette(); const li = ev.target.closest('[data-i]'); if (li) choose(+li.dataset.i); });
$('#palette-input').addEventListener('input', (ev) => { palSel = 0; renderPalette(ev.target.value); });
$('#palette-input').addEventListener('keydown', (ev) => {
  if (ev.key === 'Escape') closePalette();
  else if (ev.key === 'ArrowDown') { ev.preventDefault(); palSel = Math.min(palItems.length - 1, palSel + 1); renderPalette(ev.target.value); }
  else if (ev.key === 'ArrowUp') { ev.preventDefault(); palSel = Math.max(0, palSel - 1); renderPalette(ev.target.value); }
  else if (ev.key === 'Enter') choose(palSel);
});

/* ───────────── boot ───────────── */
// Automation hook (used by scripts/snapshot.mjs; handy for embedding/recording too).
// finish(): jump the running scene transitions (main stage and open inside view) to their last frame.
window.__isx = { stage, go, replay, course: C, finish() { stage.finish(); inspect?.stage?.finish(); }, get state() {
  // inside: the open drill-down, ready once its figure document loaded or its first scene is drawn
  const inside = inspect ? { kind: inspect.data.kind, ready: !!inspect.ready, animating: !!inspect.stage?.anim } : null;
  return { lessonId: X.lessonId, step: X.step, animating: !!stage.anim, inside };
} };
document.fonts?.ready.then(() => stage.refit());
route();
document.documentElement.removeAttribute('data-booting');
