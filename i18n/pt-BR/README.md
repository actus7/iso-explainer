# iso-explainer em português (pt-BR)

> 🇺🇸 [English](../../README.md) · a skill instalada (npm e ZIP) é em inglês; esta pasta não vai no pacote.

Esta pasta guarda a versão em português da skill e dos exemplos:

| Caminho | O que é |
|---|---|
| [`skill/SKILL.md`](skill/SKILL.md) | o SKILL.md traduzido (fluxo de trabalho e regras de qualidade) |
| [`skill/references/`](skill/references/) | as 12 referências traduzidas (esquema, entidades, layout, looks, modos docs e história…) |
| [`examples/`](examples/) | os exemplos em português: o curso, o tour de arquitetura, a história e o catálogo de looks |

O `skill/SKILL.md` acompanha o fluxo atual (`make`, `harvest --mode docs`, `vectorize`); as referências traduzidas estão congeladas na 1.6.0 (sem arte nos blocos nem os novos comandos). A versão de referência é a em inglês, em [`skills/iso-explainer/`](../../skills/iso-explainer/). Os nomes dos exemplos mudaram na versão em inglês:

| pt-BR (aqui) | inglês (na skill) |
|---|---|
| `engenharia-na-pratica.course.json` | `engineering-in-practice.course.json` |
| `arquitetura-pedidos.docs.json` | `orders-architecture.docs.json` |
| `historia-pedidos.story.json` | `orders-story.story.json` |
| `catalogo-looks.course.json` | `looks-catalog.course.json` |
| `looks/impressora.mjs` | `looks/printer.mjs` |

**O idioma dos seus explainers não depende desta pasta.** A skill escreve o curso no idioma em que você conversa com o agente (ou no que você pedir), com `meta.locale: "pt-BR"`, e a interface da página já vem em português.

Demos em português: [actus7.github.io/iso-explainer/pt-BR/](https://actus7.github.io/iso-explainer/pt-BR/).
