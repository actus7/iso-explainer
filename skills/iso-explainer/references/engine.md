# Motor: como funciona, como estender, como publicar

## Arquitetura

```
curso.json ──scripts/lib/resolve.mjs──▶ curso resolvido (cenas completas por passo)
                                              │
scripts/build.mjs ── empacota icons.js + engine.js + app.js (IIFEs) + styles.css + fontes ──▶ index.html
```

- `engine.js` — tudo que é palco. Puro SVG gerado como string, sem dependências.
  - `iso(x,y,z)` projeção; `prism()` caixa arredondada (silhueta hexagonal, topo, lateral, brilho, bisel); `roundPoly`/`roundLine` cantos arredondados; `clipStart/clipEnd` recortam links no contorno das entidades.
  - `RENDER[type](e) → { body, over, poly, boxes, bounds }`: `body` vai na camada ordenada por profundidade, `over` (pílulas/rótulos) sempre por cima, `poly` recorta links, `boxes` são obstáculos precisos para rótulos, `bounds` alimenta a câmera.
  - `Stage`: camadas `floor → links → packets → ents → over → hud`.
    - `frame(scenes)` pré-calcula o plano de câmera de cada passo em sequência (estabilidade).
    - `goTo(scene)` faz o diff: **sai** (420 ms, afunda e some) → **move** (820 ms, interpola todo campo numérico; tags/rótulos fazem crossfade) → **entra** (680 ms, cai com easing *back*, escalonado 130 ms em ordem de profundidade) → links se desenham (560 ms, `stroke-dashoffset`) → câmera interpola junto → ao assentar: fluxos começam e entidades novas/alteradas ganham halo.
    - `layoutOf` + `planFor`: limites da cena (entidades + amostras dos links + rótulos), escolha de canto para o `panel`, posicionamento de rótulos por custo, zoom em passos de 0.05.
    - `tick` (rAF): câmera, tweens, ordenação de profundidade, links, pacotes (`getPointAtLength` no path), efeitos.
    - Gestos: Ctrl/⌘+roda, duplo clique/toque, arrastar com zoom, pinça, swipe (`onSwipe`).
- `app.js` — shell: lê `window.__COURSE__`, monta a página, rotas `#/licao/passo` (1-based), progresso/tema/voz no `localStorage` (`isx:<meta.id>:*`), HUD, timeline, guia, busca, atalhos.

Movimento reduzido (`prefers-reduced-motion`): transições instantâneas e metade do tráfego.

## Gancho de automação

`window.__isx = { stage, go(lessonId, stepIndex), replay(), course, state }` — `state.animating` diz se a transição terminou. Útil para gravar vídeo/GIF (Playwright `recordVideo` + `go` em sequência), testes e embutir num site (`<iframe src="index.html#/licao/3">`).

## Estender

**Nova entidade**: escreva `renderX(e)` em `engine.js` devolvendo `{ body, over, poly, boxes, bounds }` (use `iso`, `prism`, `paintPrism`, `pill`, `boxOf`), registre em `RENDER`, `DEFAULTS` (todo campo animável precisa de padrão numérico), `footprint`/`centerOf` se a forma não for quadrada, `ENTER_FROM`/`EXIT_TO` se quiser outra entrada, e adicione o tipo em `ENTITY_TYPES` no `resolve.mjs`.

**Novo tipo de pacote**: forma em `Stage.launch`, cores em `styles.css` (`.pkt--x`, `.pkt--x.pkt--back`, `.lg--x`), velocidade opcional em `KIND_SPEED`, rótulo em `STRINGS` (app.js) e em `PACKET_KINDS` (resolve.mjs).

**Novo formato de métrica**: `fmtMetric` em `app.js`.

**Novo idioma**: copie o bloco `pt-BR` de `STRINGS`, traduza (inclusive `metricLabels`) e use `meta.locale`.

**Novo estilo de link**: `.link--x` no CSS, marcador em `updateLinks`, nome em `LINK_STYLES`.

Mantenha cores novas do SVG em hex minúsculo para herdarem o tema escuro.

## Gerar cursos com código

Um `.mjs` pode exportar o curso montado por funções (útil para N servidores, anéis, grades):
```js
const server = (i) => ({ type: 'block', x: 6, y: -2 + i * 8, s: 3.6, label: [`API ${i + 1}`] });
export default { meta: {...}, modules: [...], lessons: [{ ..., steps: [{ ..., scene: { entities: Object.fromEntries([0,1,2].map(i => [`api${i}`, server(i)])) } }] }] };
```
`node scripts/build.mjs curso.mjs`.

## Deploy

O build gera um HTML único, sem requisições externas (com `--fonts inline`, padrão).
- **Vercel**: pasta com `index.html` → `npx vercel deploy --prod` (ou arraste a pasta no painel). Para cache longo, nada a configurar.
- **Netlify**: arraste para app.netlify.com/drop uma pasta só com o `index.html` (não a `.iso-explainer/<id>/` inteira, que leva `course.json` e `shots/`).
- **GitHub Pages**: commit de `index.html` em `docs/` ou na branch `gh-pages`.
- **Artifact / anexo**: o arquivo já é autocontido; abra direto do disco.
- `--fonts google` gera um HTML ~110 KB menor que baixa a fonte do Google Fonts; `--fonts none` usa a monoespaçada do sistema.

Imagem de compartilhamento: gere a captura com `snapshot.mjs --step N --viewport desktop` (1440×900), recorte para 1200×630 em qualquer editor e aponte `meta.ogImage` para a URL pública.

## Licenças de terceiros

Ícones: Lucide (ISC) — `assets/runtime/LUCIDE-LICENSE.txt`. Fonte: JetBrains Mono (SIL OFL 1.1) — `assets/fonts/OFL.txt`. O motor e o shell são código original desta skill.
