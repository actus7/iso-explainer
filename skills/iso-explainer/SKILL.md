---
name: iso-explainer
description: "Diagramas isométricos animados passo a passo (JSON → um HTML): ensinar system design, documentar a arquitetura de um repo ou contar a história das decisões. Use para explicar fluxos e pipelines."
---

# iso-explainer

Transforma um sistema, uma arquitetura ou um fluxo de trabalho em uma **aula interativa**: cada ideia é um diagrama isométrico animado que a pessoa percorre passo a passo. Blocos caem na cena, links se desenham, pacotes de requisição circulam, servidores esquentam e caem, métricas do HUD contam até o novo valor, e um painel lateral narra o porquê de cada mudança.

O agente escreve **um JSON tipado** (o curso). Um compilador determinístico gera **um único `index.html`** autocontido (fontes, ícones e motor embutidos, ~350 KB), pronto para abrir offline, publicar como artifact ou fazer deploy na Vercel/Netlify/GitHub Pages.

Use quando pedirem: explicar uma arquitetura, "mostrar como o fluxo funciona", demonstrar um pipeline (webhook → fila → worker, CI/CD, agente com ferramentas, ETL), comparar antes/depois de uma refatoração, ensinar system design, documentar um incidente passo a passo, ou "fazer algo tipo o archify / designed-to-scale".

## Três modos

- **Curso** (padrão): ensina um conceito. Arco problema → técnica → solução → trade-off → resumo. Progresso, lições concluídas, "Você vai aprender".
- **Documentação** (`"meta": { "mode": "docs" }`): **mostra como um sistema existente funciona** — para chefe, time, cliente, onboarding, revisão de arquitetura. Mesmo visual; vocabulário vira Sistema / Visões / Neste fluxo / Pontos-chave, some o que é de curso, capítulos de arquitetura (visão geral, componente, fluxo, dados, integração, falha, decisão, risco, proposta) e o padrão de **foco** (`dim`) para destacar um trecho por passo. Leia `references/architecture-mode.md`.

- **História** (`"meta": { "mode": "story" }`): **conta como o sistema chegou até aqui** — cada passo é um momento datado (incidente, motivação, decisão, consequência) com o registro da decisão (contexto, alternativas descartadas, consequências) e as **fontes** citadas; a arquitetura no palco é a daquela época. Material vem de `scripts/harvest.mjs` (ADRs, RFCs, git, sessões do Claude Code/Codex, exports). Leia `references/story-mode.md`.

Nos três modos, qualquer caixa pode ter **`inside`**: uma lupa aparece nela e, ao clicar, a câmera mergulha e abre a visão interna — um mini-diagrama com passos próprios ou uma figura interativa de mecanismo feita com a skill **anatomy** (token bucket, LSM tree, circuit breaker…). Leia `references/inside.md`.

Escolha pelo pedido: "explicar/ensinar X" → curso; "mostrar/documentar/apresentar o nosso sistema / como ficou a arquitetura" → docs; "contar a história / por que decidimos / evolução / onboarding com contexto" → história.

## O que o resultado tem (já pronto, não reimplemente)

- Palco isométrico SVG com 8 entidades: `block` (serviço), `device` (laptop/celular), `db` (cilindro com nível), `crowd` (multidão), `queue` (fila de bolinhas), `zone` (região tracejada), `ghost` (planejado), `panel` (cartão de informações ancorado num canto).
- Transições automáticas entre passos: o que sai some, o que muda é interpolado, o que entra cai com bounce e escalonamento, links se desenham, a câmera reenquadra sozinha e destaca o que é novo.
- Pacotes animados em rotas de links: requisição/resposta (`bounce`), espera (`hold`), falha probabilística (`fail`), rodízio ou pesos entre rotas, fan-out, 14 tipos visuais.
- Estados de entidade: `cpu` (medidor), `heat` (sobrecarga pulsando), `dead` (cinza com X), `dim`, `tags` (pílulas), `lift`.
- Shell completo: árvore de módulos/lições com progresso, cabeçalho, HUD de métricas com níveis bom/alerta/ruim e contagem animada, legenda, timeline de passos, painel do passo (capítulo colorido, texto, callout, "o que mudou"), objetivos que vão sendo marcados, busca ⌘K, tema claro/escuro (remapeamento automático de cores), leitura em voz alta, atalhos (← → R Espaço 0), rotas `#/licao/passo`, zoom/pan/pinça, swipe no celular, tela cheia, layouts desktop/tablet/celular, i18n pt-BR/en/es.

## Fluxo de trabalho

`SKILL_DIR` = a pasta deste arquivo. Os scripts precisam de Node ≥ 18.

0. **Modo história?** Rode primeiro `node SKILL_DIR/scripts/harvest.mjs <repo> --out dossier` e leia `dossier.md` (ver `references/story-mode.md`).
1. **Entenda o sistema e o objetivo da aula.** Uma lição responde *uma* pergunta ("por que precisamos de fila?"). Se o material for um repositório, leia o código antes de desenhar — nunca invente componentes.
2. **Escreva o roteiro antes do JSON.** Curso: 6–12 passos no arco *problema → técnica(s) → solução → trade-off → resumo* (`references/storytelling.md`). Docs: visão geral completa → um passo de foco por fluxo/componente → decisões (`references/architecture-mode.md`). Cada passo muda **uma** coisa visível.
3. **Profundidade:** em docs/história, **toda caixa principal** ganha `inside`; em curso, as peças cujo mecanismo é o assunto. Sistema interno → visão nativa; mecanismo/algoritmo → figura do anatomy.
4. **Planeje o layout.** Escolha coordenadas com as receitas de `references/layout.md` (eixos isométricos, espaçamentos, roteamento de links). Desenhe a cena *final* primeiro e derive as anteriores removendo peças — assim nada precisa mudar de lugar.
5. **Escreva o curso.** Comece de `assets/templates/starter.course.json` (ou de `examples/engenharia-na-pratica.course.json`, que mostra tudo). Use `defs` + herança entre passos para manter o JSON curto. Esquema completo em `references/schema.md`; entidades em `references/entities.md`.
6. **Valide:** `node SKILL_DIR/scripts/validate.mjs curso.json` — corrija todos os erros e leia os avisos (sobreposições, textos longos, rotas inválidas).
7. **Compile:** `node SKILL_DIR/scripts/build.mjs curso.json -o dist/index.html`
8. **Confira visualmente** (se houver Playwright/Chromium): `node SKILL_DIR/scripts/snapshot.mjs dist/index.html --out shots --viewport all --theme both`. Abra os PNGs, leia `shots/report.json` (sobreposições de rótulos, coisas sob o HUD, erros de console) e ajuste coordenadas até ficar limpo. O script usa o Chromium do Playwright ou, na falta dele, o Chrome/Edge instalado (ou `CHROME_PATH`). Sem Playwright, abra o HTML num navegador e percorra os passos.
9. **Entregue** o `index.html` (ou publique). Deploy: `references/engine.md#deploy`.

## Regras de qualidade (o que separa uma aula boa de um diagrama qualquer)

- **Um conceito por passo.** Se o "o que mudou" tem mais de 3 linhas, divida o passo.
- **Mostre, depois explique.** A cena tem que tornar o problema *visível* (pacotes lentos, `heat`, `dead`, falhas `fail`, fila crescendo) antes do texto dar a solução.
- **Números contam a história.** 3–5 métricas no HUD que mudam de forma significativa entre passos (latência, vazão, erros, custo, profundidade da fila). Use `good`/`warn` para colorir.
- **Texto curto.** Título ≤ 48 caracteres; `body` = 1–2 parágrafos, ≤ 70 palavras; `short` ≤ 14 caracteres; rótulos de link ≤ 28; no máximo um `callout`.
- **Até ~12 entidades por cena** e ≤ 8 pílulas no total. Detalhe vai para o texto ou para um `panel`.
- **Espaço:** ≥ 3 unidades de grade entre footprints; ≥ 6 quando houver pílulas/rótulos entre eles. Pílulas `tags`/`cpu` ficam *acima* do bloco — deixe espaço em cima ou use `"pills": "below"`.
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
| `references/inside.md` | Ao dar profundidade a uma caixa: `inside` nativo (passos internos) ou figura HTML/SVG da skill anatomy. |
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
scripts/snapshot.mjs     screenshots por passo + auditoria de layout (Playwright)
scripts/harvest.mjs      dossiê cronológico de ADRs/RFCs/git/sessões de agentes (segredos mascarados)
scripts/lib/resolve.mjs  expansão de defs/herança/coordenadas (usado pelos dois acima)
assets/runtime/          motor (engine.js), shell (app.js), styles.css, icons.js, template.html
assets/fonts/            JetBrains Mono (OFL)
assets/templates/starter.course.json   ponto de partida mínimo
examples/engenharia-na-pratica.course.json   curso completo com 2 lições (system design + workflow)
examples/arquitetura-pedidos.docs.json       tour de arquitetura em modo docs (foco, falhas, decisões)
examples/historia-pedidos.story.json         a história do mesmo sistema em modo story (ADRs, fontes, datas)
examples/figures/token-bucket.html           figura de mecanismo usada como `inside` (no lugar de uma figura do anatomy)
```
