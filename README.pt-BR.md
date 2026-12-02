# iso-explainer

> 🇺🇸 [Read in English](README.md) · a skill é em inglês; tradução da documentação e exemplos em português em [`i18n/pt-BR/`](i18n/pt-BR/README.md)

**Skill para agentes de IA que transforma sistemas, arquiteturas e a história de um projeto em diagramas isométricos animados, passo a passo.** Cada caixa é uma pequena máquina que faz o seu papel: a cancela do gateway sobe a cada requisição, a esteira da fila leva as mensagens, a prensa do worker desce a cada job.

O agente escreve um JSON tipado; um compilador gera **um único `index.html`** autocontido, que funciona offline e pode ser publicado em qualquer lugar.

![Tour de arquitetura](docs/img/architecture.png)

## Instalar

**Claude Code**

```bash
npx iso-explainer install            # ~/.claude/skills/iso-explainer (todos os projetos)
npx iso-explainer install --project  # ./.claude/skills/iso-explainer (versionada com o repo)
```

Para atualizar, rode de novo com `--force`. Os scripts também rodam sem instalar: `npx iso-explainer make|validate|build|snapshot|harvest|vectorize …`.

**Codex, Cursor, OpenCode, Gemini CLI e outros agentes compatíveis** (via [skills CLI](https://github.com/vercel-labs/skills)):

```bash
npx skills add actus7/iso-explainer -g
```

**claude.ai**: baixe `iso-explainer.zip` na [última release](../../releases/latest) e envie em *Personalizar → Skills → + → Criar skill → Enviar skill*.

**Manual**: copie `skills/iso-explainer/` para a pasta de skills do seu agente (ex.: `~/.claude/skills/iso-explainer`).

Requer Node.js ≥ 18.17. A auditoria visual usa o Playwright quando o encontra (local, `PLAYWRIGHT_PATH` ou instalação global), com o Chromium dele ou um Chrome/Edge instalado; sem Playwright, ela controla um Chrome/Edge instalado via DevTools (Node ≥ 22) e, sem navegador nenhum, ainda faz uma auditoria estática do layout.

## Três modos

| Modo | Para quê | Demo |
|---|---|---|
| **Curso** | ensinar um conceito: problema → técnica → solução → trade-off | [Engenharia na Prática](https://actus7.github.io/iso-explainer/pt-BR/curso.html) |
| **Documentação** (`mode: "docs"`) | mostrar como um sistema existente funciona, fluxo por fluxo, com foco no trecho de cada passo | [Plataforma de Pedidos: arquitetura](https://actus7.github.io/iso-explainer/pt-BR/arquitetura.html) |
| **História** (`mode: "story"`) | contar por que o sistema é assim: cada decisão com contexto, alternativas descartadas, consequências e fontes (ADRs, RFCs, PRs, sessões de agentes) | [Plataforma de Pedidos: a história](https://actus7.github.io/iso-explainer/pt-BR/historia.html) |

## Caixas que mostram o que fazem

Os blocos são desenhados como **objetos cujo funcionamento é o papel do componente**, no estilo da skill [anatomy](https://github.com/wheresryan22/anatomy) (cujo kit, MIT, vem embutido): muitas peças pequenas e precisas, sombreamento em quatro tons, uma peça acesa que se move, movimento calmo guiado pela cena. São 24 looks. Infraestrutura: `gateway`, `queue`, `server`, `balancer`, `worker`, `database`, `cache`, `external`, `dlq`, `scheduler`, `llm`, `webhook`, `storage`, `search`, `auth`, `monitor`, `stream`, `config`. Dentro de um serviço: `controller`, `service`, `repository`, `validator`, `middleware`, `adapter` — abrir uma API mostra um balcão que carimba e uma bancada de engrenagens, não cubos. A caixa escolhe pelo ícone ou por `"look"`; `"look": "box"` mantém o cubo clássico.

Se nenhum serve, **o agente escreve o próprio look** para o curso: um `.mjs` pequeno, sem imports, que recebe o kit de desenho (`"looks": ["./looks/impressora.mjs"]`). O `validate` carrega e desenha o look antes do build, e o build o embute — a página continua um arquivo único, offline. **[▶ Catálogo](https://actus7.github.io/iso-explainer/pt-BR/catalogo.html)**

Um terceiro que se explica pela marca pode **vestir o próprio logo**: declare um SVG (`"art": { "acme": "./art/acme.svg" }`) e dê ao bloco `"art": "acme"`. O logo é pintado em projeção isométrica na face frontal do bloco e mantém as cores no tema escuro. O `validate` reconstrói o arquivo a partir de uma lista branca, então scripts, handlers, imagens embutidas e links externos nunca chegam à página. Só tem PNG ou JPG? Vetorize antes, com o [Unlimited-SVG](https://github.com/baidu/Unlimited-SVG) numa GPU, ou Inkscape/potrace sem GPU (`references/looks.md`).

![O catálogo de looks](docs/img/catalog.png)

Em qualquer modo, uma caixa pode ter **`inside`**: uma lupa aparece nela e, ao clicar, a câmera mergulha e abre a visão interna. Pode ser um mini-diagrama com passos próprios ou uma **figura de mecanismo** construída como objeto real (o token bucket é um tubo de fichas com dispensador e catraca), feita com `assets/figure/figure.mjs`. A figura segue o tema sem recarregar, `Esc` fecha de dentro dela, e `#/lição/passo/caixa` abre a visão direto.

<p>
<img src="docs/img/course.png" width="49%" alt="Modo curso"> <img src="docs/img/story.png" width="49%" alt="Modo história com registro de decisão">
</p>
<p><img src="docs/img/inside-view.png" width="98%" alt="Visão interna de um componente"></p>

## Idioma

A skill é escrita em inglês, mas o explainer sai **no idioma em que você conversa com o agente**: títulos, texto dos passos, rótulos, nomes das métricas e o glossário, com `meta.locale` correspondente. Peça outro idioma, ou o idioma da documentação do projeto, e ele segue o pedido. A interface da página (botões, linha do tempo, registros de decisão) já vem em português, inglês e espanhol; para outros idiomas, o agente traduz essas palavras em `meta.strings`.

## Como pedir ao agente

```text
Use a skill iso-explainer para fazer um tour da arquitetura deste repositório (modo docs):
a visão principal é o caminho de um pedido; dê "inside" ao worker de cobrança.
```

```text
Use iso-explainer em modo story: rode o harvest neste repositório e conte a história
das decisões de arquitetura de 2025, citando ADRs, PRs e sessões.
```

```text
Use iso-explainer para criar uma aula sobre por que precisamos de filas, com 8 passos.
```

## Onde ficam os arquivos

Cada explainer ganha a sua pasta na raiz do projeto, então nada colide:

```
.iso-explainer/
  checkout/
    course.json    a fonte que o agente escreve
    index.html     a página (o build grava aqui por padrão)
    shots/         capturas e report.json da auditoria de layout
```

`.iso-explainer/` fica fora do git, a menos que você queira versionar. Na primeira vez em que a pasta não está nem ignorada nem versionada, o agente pergunta: se você disser não, ele acrescenta `.iso-explainer/` ao `.gitignore`; se disser sim, você commita a pasta e só `shots/` fica ignorada.

## O que vem na skill

```
skills/iso-explainer/
  SKILL.md                  fluxo de trabalho e regras de qualidade para o agente
  references/               esquema, entidades, layout, fluxos, roteiro, docs, história, inside, design system, motor
  scripts/make.mjs          um comando até a página limpa: corrige layout/rótulos sozinho e devolve o conteúdo em make-report.json
  scripts/validate.mjs      valida o curso (erros com caminho JSON, geometria, textos)
  scripts/build.mjs         curso → index.html único
  scripts/snapshot.mjs      screenshots por passo (+ cada visão interna) e auditoria de layout (Playwright → Chrome/Edge via DevTools → estática)
  scripts/harvest.mjs       história: dossiê de ADRs, RFCs, git e (opcional) sessões de agentes, segredos mascarados; --mode docs: a estrutura do repo
  scripts/vectorize.mjs     PNG/JPG → SVG limpo para a arte do curso
  assets/runtime/           motor isométrico, shell, os 24 looks, o kit do anatomy (MIT), estilos, ícones
  assets/figure/            construtor de páginas de figura de mecanismo
  examples/                 um curso, um tour de arquitetura, uma história, o catálogo de looks e uma figura
```

## Licença

MIT. Ícones [Lucide](https://lucide.dev) (ISC), fonte [JetBrains Mono](https://www.jetbrains.com/lp/mono/) (OFL) e o kit do [anatomy](https://github.com/wheresryan22/anatomy) (MIT, © 2026 Ryan) mantêm suas licenças.
Inspirado na linguagem visual de cursos interativos de system design e no fluxo JSON → HTML do [Archify](https://github.com/tt-a1i/archify). Nenhum código desses projetos foi copiado.
