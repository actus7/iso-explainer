# iso-explainer

> 🇺🇸 [Read in English](README.md)

**Skill para agentes de IA que transforma sistemas, arquiteturas e a história de um projeto em diagramas isométricos animados, passo a passo.**

O agente escreve um JSON tipado; um compilador gera **um único `index.html`** autocontido, que funciona offline e pode ser publicado em qualquer lugar.

![Tour de arquitetura](docs/img/arquitetura.png)

## Instalar

**Claude Code**

```bash
npx iso-explainer install            # ~/.claude/skills/iso-explainer (todos os projetos)
npx iso-explainer install --project  # ./.claude/skills/iso-explainer (versionada com o repo)
```

Para atualizar, rode de novo com `--force`. Os scripts também rodam sem instalar: `npx iso-explainer validate|build|snapshot|harvest …`.

**Codex, Cursor, OpenCode, Gemini CLI e outros agentes compatíveis** (via [skills CLI](https://github.com/vercel-labs/skills)):

```bash
npx skills add actus7/iso-explainer -g
```

**claude.ai**: baixe `iso-explainer.zip` na [última release](../../releases/latest) e envie em *Personalizar → Skills → + → Criar skill → Enviar skill*.

**Manual**: copie `skills/iso-explainer/` para a pasta de skills do seu agente (ex.: `~/.claude/skills/iso-explainer`).

Requer Node.js ≥ 18 para os scripts. Playwright é opcional (só para a conferência visual).

Para figuras de mecanismos dentro das caixas, instale também a skill irmã [anatomy](https://github.com/wheresryan22/anatomy):

```bash
npx skills add wheresryan22/anatomy -g
```

## Três modos

| Modo | Para quê | Demo |
|---|---|---|
| **Curso** | ensinar um conceito: problema → técnica → solução → trade-off | [Engenharia na Prática](https://actus7.github.io/iso-explainer/curso.html) |
| **Documentação** (`mode: "docs"`) | mostrar como um sistema existente funciona, fluxo por fluxo, com foco no trecho de cada passo | [Plataforma de Pedidos: arquitetura](https://actus7.github.io/iso-explainer/arquitetura.html) |
| **História** (`mode: "story"`) | contar por que o sistema é assim: cada decisão com contexto, alternativas descartadas, consequências e fontes (ADRs, RFCs, PRs, sessões de agentes) | [Plataforma de Pedidos: a história](https://actus7.github.io/iso-explainer/historia.html) |

Em qualquer modo, uma caixa pode ter **`inside`**: uma lupa aparece nela e, ao clicar, a câmera mergulha e abre a visão interna. Pode ser um mini-diagrama com passos próprios ou uma figura interativa de mecanismo feita com o anatomy.

<p>
<img src="docs/img/curso.png" width="49%" alt="Modo curso"> <img src="docs/img/historia.png" width="49%" alt="Modo história com registro de decisão">
</p>
<p><img src="docs/img/inside.png" width="98%" alt="Visão interna de um componente"></p>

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

## O que vem na skill

```
skills/iso-explainer/
  SKILL.md                  fluxo de trabalho e regras de qualidade para o agente
  references/               esquema, entidades, layout, fluxos, roteiro, docs, história, inside, design system, motor
  scripts/validate.mjs      valida o curso (erros com caminho JSON, geometria, textos)
  scripts/build.mjs         curso → index.html único
  scripts/snapshot.mjs      screenshots por passo + auditoria de layout (Playwright)
  scripts/harvest.mjs       dossiê cronológico de ADRs, RFCs, git e sessões do Claude Code/Codex (segredos mascarados)
  assets/runtime/           motor isométrico, shell, estilos, ícones
  examples/                 um curso, um tour de arquitetura, uma história e uma figura de mecanismo
```

## Licença

MIT. Ícones [Lucide](https://lucide.dev) (ISC) e fonte [JetBrains Mono](https://www.jetbrains.com/lp/mono/) (OFL) mantêm suas licenças.
Inspirado na linguagem visual de cursos interativos de system design e no fluxo JSON → HTML do [Archify](https://github.com/tt-a1i/archify). Nenhum código desses projetos foi copiado.
