---
name: iso-explainer
description: "Diagramas isométricos animados passo a passo (JSON → um HTML offline): ensinar system design, documentar a arquitetura de um repo ou contar a história das decisões. Use para explicar fluxos, pipelines, filas, cache, escala, incidentes e antes/depois. Animated step-by-step isometric diagrams: explain an architecture, teach system design, give a repo architecture tour, tell the story of design decisions (ADRs), visualize a request flow or pipeline."
---

# iso-explainer

> Tradução de leitura. A skill instalada usa a versão em inglês ([`skills/iso-explainer/SKILL.md`](../../../skills/iso-explainer/SKILL.md)). Os exemplos citados abaixo estão em português em [`i18n/pt-BR/examples/`](../examples/); na skill eles têm nomes em inglês (veja [`i18n/pt-BR/README.md`](../README.md)).

Transforma um sistema, uma arquitetura ou um fluxo de trabalho em uma **aula interativa**: cada ideia é um diagrama isométrico animado que a pessoa percorre passo a passo. Cada caixa é um **objeto que faz o seu papel** — a cancela do gateway sobe a cada requisição, a esteira da fila anda, a prensa do worker desce a cada job —, links se desenham, pacotes circulam, servidores esquentam e caem, métricas do HUD contam até o novo valor, e um painel lateral narra o porquê de cada mudança.

O agente escreve **um JSON tipado** (o curso). Um compilador determinístico gera **um único `index.html`** autocontido (fontes, ícones e motor embutidos, ~420–530 KB), pronto para abrir offline, publicar como artifact ou fazer deploy na Vercel/Netlify/GitHub Pages.

Use quando pedirem: explicar uma arquitetura, "mostrar como o fluxo funciona", demonstrar um pipeline (webhook → fila → worker, CI/CD, agente com ferramentas, ETL), comparar antes/depois de uma refatoração, ensinar system design, documentar um incidente passo a passo, ou "fazer algo tipo o archify / designed-to-scale".

## Três modos

- **Curso** (padrão): ensina um conceito. Arco problema → técnica → solução → trade-off → resumo. Progresso, lições concluídas, "Você vai aprender".
- **Documentação** (`"meta": { "mode": "docs" }`): **mostra como um sistema existente funciona** — para chefe, time, cliente, onboarding, revisão de arquitetura. Mesmo visual; vocabulário vira Sistema / Visões / Neste fluxo / Pontos-chave, some o que é de curso, capítulos de arquitetura (visão geral, componente, fluxo, dados, integração, falha, decisão, risco, proposta) e o padrão de **foco** (`dim`) para destacar um trecho por passo. Leia `references/architecture-mode.md`.
- **História** (`"meta": { "mode": "story" }`): **conta como o sistema chegou até aqui** — cada passo é um momento datado (incidente, motivação, decisão, consequência) com o registro da decisão (contexto, alternativas descartadas, consequências) e as **fontes** citadas; a arquitetura no palco é a daquela época. Material vem de `scripts/harvest.mjs` (ADRs, RFCs, git, sessões do Claude Code/Codex, exports). Leia `references/story-mode.md`.

Nos três modos, qualquer caixa pode ter **`inside`**: uma lupa aparece nela e, ao clicar, a câmera mergulha e abre a visão interna — um mini-diagrama com passos próprios ou uma figura interativa que constrói o mecanismo como um objeto real (token bucket, LSM tree, circuit breaker…), feita com o kit do [anatomy](https://github.com/wheresryan22/anatomy) embutido aqui. Leia `references/inside.md`.

Escolha pelo pedido: "explicar/ensinar X" → curso; "mostrar/documentar/apresentar o nosso sistema / como ficou a arquitetura" → docs; "contar a história / por que decidimos / evolução / onboarding com contexto" → história.

## O que o resultado tem (já pronto, não reimplemente)

- Palco isométrico SVG com 8 entidades: `block` (serviço), `device` (laptop/celular), `db` (banco), `crowd` (multidão), `queue` (fila de bolinhas), `zone` (região tracejada), `ghost` (planejado), `panel` (cartão de informações ancorado num canto).
- **24 looks** para `block`/`db`, escolhidos pelo `glyph` ou por `look` e animados pelo tráfego e pela `cpu` (`references/looks.md`): infraestrutura (gateway, queue, server, balancer, worker, database, cache, external, dlq, scheduler, llm, webhook, storage, search, auth, monitor, stream, config) e camadas de código (controller, service, repository, validator, middleware, adapter). O curso pode trazer **looks próprios** (`"looks": ["./looks/x.mjs"]`), que o `validate` desenha e confere antes do build.
- Transições automáticas entre passos: o que sai some, o que muda é interpolado, o que entra cai com bounce e escalonamento, links se desenham, a câmera reenquadra sozinha e destaca o que é novo.
- Pacotes animados em rotas de links: requisição/resposta (`bounce`), espera (`hold`), falha probabilística (`fail`), rodízio ou pesos entre rotas, fan-out, 14 tipos visuais.
- Estados de entidade: `cpu` (medidor), `heat` (sobrecarga pulsando), `dead` (cinza com X), `dim`, `tags` (pílulas), `lift`.
- Shell completo: árvore de módulos/lições com progresso, cabeçalho, HUD de métricas com níveis bom/alerta/ruim e contagem animada, legenda, timeline de passos, painel do passo (capítulo colorido, texto, callout, "o que mudou"), objetivos que vão sendo marcados, busca ⌘K, tema claro/escuro (remapeamento automático de cores), leitura em voz alta, atalhos (← → R Espaço 0), rotas `#/licao/passo`, zoom/pan/pinça, swipe no celular, tela cheia, layouts desktop/tablet/celular, i18n pt-BR/en/es.

## Fluxo de trabalho

`SKILL_DIR` = a pasta deste arquivo. Os scripts precisam de Node ≥ 18.

0. **Modo história?** Rode primeiro `node SKILL_DIR/scripts/harvest.mjs <repo> --out .iso-explainer/<id>/dossier` e leia `dossier.md` de lá (ver `references/story-mode.md`).
1. **Entenda o sistema e o objetivo da aula.** Uma lição responde *uma* pergunta ("por que precisamos de fila?"). Se o material for um repositório, leia o código antes de desenhar — nunca invente componentes.
2. **Escreva o roteiro antes do JSON.** Curso: 6–12 passos no arco *problema → técnica(s) → solução → trade-off → resumo* (`references/storytelling.md`). Docs: visão geral completa → um passo de foco por fluxo/componente → decisões (`references/architecture-mode.md`). Cada passo muda **uma** coisa visível.
3. **Objetos e profundidade.** Dê a **toda** peça com papel — inclusive as de dentro de um `inside`, como controller, service e repository — o `look` que diz a verdade sobre ela (ou o `glyph` que o escolhe). Se nenhum dos 24 serve, **escreva um look para o curso** em vez de deixar o cubo; `"look": "box"` só para estados e conceitos abstratos (`references/looks.md`). Em docs/história, **toda caixa principal** ganha `inside`; em curso, as peças cujo mecanismo é o assunto. Sistema interno → visão nativa; mecanismo/algoritmo → figura construída com `assets/figure/figure.mjs` (`references/inside.md`, `references/figure-craft.md`).
4. **Layout: omita `x`/`y`.** Entidades sem posição são colocadas pelo layout automático (exceto `queue`, que precisa de `x`/`y`, e `zone`/`crowd`/`panel`, que têm geometria própria) (colunas na ordem do fluxo dos `links`, folhas ao lado do seu componente, espaço para rótulos) — é o caminho padrão e o mais seguro. Declare todas as entidades da lição em `defs` (a cena *final*) e derive os passos mostrando/ocultando peças, assim nada muda de lugar. Só fixe coordenadas quando a posição *é* a explicação (zonas, regiões, antes/depois), usando as receitas de `references/layout.md`. Passos que esmaecem o resto (`dim`) fazem a câmera aproximar do que ficou em foco.
5. **Escreva o curso** em `.iso-explainer/<id>/course.json` na raiz do projeto, com `meta.id` = `<id>` (minúsculas e hífens). Cada explainer tem a sua pasta: fonte, `index.html` e `shots/` ficam juntos e nada colide. Comece de `assets/templates/starter.course.json` (ou de `examples/engenharia-na-pratica.course.json`, que mostra tudo). Use `defs` + herança entre passos para manter o JSON curto. Esquema completo em `references/schema.md`; entidades em `references/entities.md`.
6. **Valide:** `node SKILL_DIR/scripts/validate.mjs .iso-explainer/<id>/course.json` — corrija todos os erros **e todos os avisos de geometria** (objetos sobrepostos, link curto demais para o rótulo) **e de cubo genérico** (`blocks drawn as a plain cube`: dê o `look` certo, ou `"look": "box"` se for estado/conceito). A correção mais simples quase sempre é apagar `x`/`y` das entidades envolvidas.
7. **Compile:** `node SKILL_DIR/scripts/build.mjs .iso-explainer/<id>/course.json` grava `.iso-explainer/<id>/index.html` (sem `-o`; use `-o` só se o usuário pedir outro lugar). Se o build imprimir `note: .iso-explainer/ is neither in .gitignore nor versioned`, **pergunte ao usuário uma vez** se quer versionar a pasta. Não (o padrão): acrescente `.iso-explainer/` ao `.gitignore`. Sim: deixe para ele commitar e acrescente `.iso-explainer/*/shots/` ao `.gitignore` (capturas da auditoria).
8. **Audite até zerar** (obrigatório quando houver Playwright): `node SKILL_DIR/scripts/snapshot.mjs .iso-explainer/<id>/index.html --viewport all --theme both --insides` (as capturas vão para `.iso-explainer/<id>/shots/`). Enquanto escreve, `--fast` (cenas estabilizadas, sem esperar tráfego) e `--step N` dão retorno rápido; a auditoria de entrega é sem `--fast`. O script sai com código 1 enquanto houver captura que não chegou ao passo/visão pedidos, erro de console ou problema de layout: rótulos sobrepostos (`overlap`), rótulo sobre outro objeto (`covers`), rótulo fora do palco (`clipped`) ou sob o HUD (`hud`), e botão que não recebe clique (`blocked`). Corrija e repita 6–8 até a última linha ser `✓ no console errors, no layout issues`. Abra também alguns PNGs: a auditoria não julga se a cena *explica*. Precisa do pacote Playwright (`npm i -D playwright`) e de um Chromium: o do Playwright (`npx playwright install chromium`), o Chrome/Edge instalado ou `CHROME_PATH`; `--lenient` só serve para explorar. Sem Playwright, diga isso ao usuário e percorra os passos à mão.
9. **Entregue** o `.iso-explainer/<id>/index.html` (diga o caminho ao usuário) (ou publique) só depois da auditoria limpa. Deploy: `references/engine.md#deploy`.

## Regras de qualidade (o que separa uma aula boa de um diagrama qualquer)

- **Um conceito por passo.** Se o "o que mudou" tem mais de 3 linhas, divida o passo.
- **O objeto é a explicação.** Uma caixa que é um objeto (cancela, esteira, prensa) ensina antes do texto; só mostre tráfego onde o objeto deve trabalhar, e deixe em repouso o que o passo não discute.
- **Mostre, depois explique.** A cena tem que tornar o problema *visível* (pacotes lentos, `heat`, `dead`, falhas `fail`, fila crescendo) antes do texto dar a solução.
- **Números contam a história.** 3–5 métricas no HUD que mudam de forma significativa entre passos (latência, vazão, erros, custo, profundidade da fila). Use `good`/`warn` para colorir.
- **Texto curto.** Título ≤ 48 caracteres; `body` = 1–2 parágrafos, ≤ 70 palavras; `short` ≤ 14 caracteres; rótulos de link ≤ 28; no máximo um `callout`.
- **Até ~12 entidades por cena** e ≤ 8 pílulas no total. Detalhe vai para o texto ou para um `panel`.
- **Espaço:** com coordenadas manuais, ≥ 3 unidades de grade entre footprints; ≥ 6 quando houver pílulas/rótulos entre eles. Pílulas `tags`/`cpu` ficam *acima* do bloco — deixe espaço em cima ou use `"pills": "below"`. Rótulo de link em cima de um objeto: mova-o ao longo da linha com `labelAt` (0–1).
- Curso: **primeiro passo = problema**, último = **resumo** (com `panel`). Docs: **primeiro = visão geral** com a cena completa, último = decisões/resumo. Metas (`goals`) apontam para os passos onde cada ideia aparece.
- Docs: **fidelidade** — só componentes e nomes que existem no código/infra; números só se medidos (senão omita `metrics`).
- **Consistência espacial:** uma entidade mantém o id e a posição ao longo da lição; mude estado (`cpu`, `dead`, `tags`), não lugar — salvo quando o movimento *é* a explicação.
- **Nunca** copie textos, marcas ou logotipos de terceiros para o curso; marca e créditos vêm de `meta`.

## Referências (carregue só o que precisar)

| Arquivo | Quando ler |
|---|---|
| `references/schema.md` | Sempre, ao escrever o JSON: curso, módulos, lições, passos, cena, herança, `defs`, métricas, legenda, glossário. |
| `references/entities.md` | Ao escolher/configurar entidades, cores, glifos (ícones Lucide), estados e tamanhos. |
| `references/layout.md` | Ao posicionar: sistema de coordenadas, receitas (pipeline, fan-out, camadas, zonas), roteamento de links e rótulos, câmera. |
| `references/storytelling.md` | Ao roteirizar um curso: arco da lição, capítulos, padrões de passo, como escrever, como escolher métricas, anti-padrões. |
| `references/looks.md` | Ao escolher o objeto de cada caixa: catálogo dos 24 looks, inferência pelo glyph, o que anima, layout, escrever um look para o curso. |
| `references/inside.md` | Ao dar profundidade a uma caixa: `inside` nativo (passos internos) ou figura (`figure.mjs`), contrato host ↔ figura, rota direta. |
| `references/figure-craft.md` | Ao construir uma figura ou um look: "o objeto é a explicação", lista de peças, ordem de pintura, acabamento, receitas do kit. |
| `references/story-mode.md` | Ao contar a evolução/decisões de um projeto: `mode: "story"`, coletor `harvest.mjs`, registro de decisão, fontes, como narrar. |
| `references/architecture-mode.md` | Ao documentar/apresentar um sistema existente: `mode: "docs"`, visões recomendadas, capítulos de arquitetura, padrão de foco, fidelidade ao código. |
| `references/flows.md` | Ao animar tráfego: rotas, tipos de pacote, `bounce`/`hold`/`fail`/pesos/fan-out, estilos de link. |
| `references/design-system.md` | Ao mudar marca/tema: tokens, componentes, tipografia, tema escuro, layouts responsivos. |
| `references/engine.md` | Ao estender o motor (nova entidade, novo pacote, novo formato de métrica), embutir, automatizar ou fazer deploy. |

## Arquivos

```
SKILL.md
scripts/validate.mjs     valida o curso (erros com caminho JSON + checagens de geometria)
scripts/build.mjs        curso → HTML único  (--fonts inline|google|none, --force)
scripts/snapshot.mjs     screenshots por passo (+ --insides) e auditoria de layout (Playwright ou Chrome/Edge)
scripts/harvest.mjs      dossiê cronológico de ADRs/RFCs/git/sessões de agentes (segredos mascarados)
scripts/lib/resolve.mjs  expansão de defs/herança/coordenadas (usado por validate e build)
scripts/lib/layout.mjs   layout automático das entidades sem x/y
scripts/lib/geometry.mjs checagens de geometria (validate e build)
scripts/lib/custom-looks.mjs carrega, confere e desenha os looks do curso
scripts/lib/browser.mjs  localiza Playwright + Chromium/Chrome/Edge (snapshot)
assets/runtime/          motor (engine.js), shell (app.js), looks (looks.js, looks-more.js, looks-core.js), kit do anatomy (kit.js, MIT),
                         styles.css, icons.js, template.html
assets/figure/figure.mjs página de figura para `inside` (cartão compacto, tema do host, loop, controles)
assets/fonts/            JetBrains Mono (OFL)
assets/templates/starter.course.json   ponto de partida mínimo
examples/engenharia-na-pratica.course.json   curso completo com 2 lições (system design + workflow)
examples/arquitetura-pedidos.docs.json       tour de arquitetura em modo docs (foco, falhas, decisões)
examples/historia-pedidos.story.json         a história do mesmo sistema em modo story (ADRs, fontes, datas)
examples/catalogo-looks.course.json         os 24 looks com tráfego + um look do curso (examples/looks/impressora.mjs)
examples/figures/token-bucket.build.mjs      figura de mecanismo (tubo de fichas) → token-bucket.html, usada como `inside`
```
