# Modo documentação: tour pela arquitetura de um sistema existente

Mesmo motor, mesmo visual. Muda o propósito: em vez de *ensinar um conceito*, **mostrar como um sistema real funciona** — para o chefe, o time, um cliente, um onboarding, uma revisão de arquitetura, um postmortem.

Ative com `"meta": { "mode": "docs" }`. Exemplo completo: `examples/arquitetura-pedidos.docs.json`.

## O que muda na interface

| Curso (padrão) | Documentação (`mode: "docs"`) |
|---|---|
| Curso · N lições | Sistema · N visões |
| Lição 1 de 3 | Visão 1 de 3 |
| Nesta lição | Neste fluxo |
| Você vai aprender | Pontos-chave |
| O que mudou | Neste passo |
| Próxima lição / Concluir curso | Próxima visão / Fim do tour |
| Buscar lições e conceitos… | Buscar componentes e fluxos… |
| Cartão de progresso, ✓ de lição concluída, toast "Lição concluída" | ocultos |
| Capítulos de aula (problema, técnica…) | capítulos de arquitetura (abaixo) |

Qualquer texto ainda pode ser trocado com `meta.strings` (chaves em `STRINGS`/`DOCS_STRINGS` no `app.js`), ex.: `"strings": { "inThisLesson": "Neste processo" }`.

No JSON os nomes continuam `lessons`/`steps` — uma "lição" aqui é uma **visão** (um fluxo, um subsistema, uma camada).

## Capítulos de arquitetura

| `chapter` | Rótulo | Cor | Use para |
|---|---|---|---|
| `overview` | Visão geral | areia | o sistema inteiro numa tela (1º passo de cada visão) |
| `component` | Componente | azul | o papel de uma peça |
| `flow` | Fluxo | violeta | o caminho de uma requisição/mensagem |
| `data` | Dados | teal | onde o dado nasce, mora, é copiado |
| `integration` | Integração | areia | terceiros, APIs externas, webhooks |
| `failure` | Falha | vermelho | o que acontece quando X cai |
| `decision` | Decisão | âmbar | por que é assim (trade-offs, ADRs) |
| `risk` | Risco | rosa | dívida técnica, pontos frágeis |
| `proposal` | Proposta | verde | como ficaria (use `ghost` para o que ainda não existe) |
| `recap` | Resumo | tinta | fechamento |

Os capítulos de aula também funcionam em modo docs, e vice-versa. Capítulos próprios: `"meta": { "chapters": { "sla": { "label": "SLA", "tone": "green" } } }` (tons: `red blue green amber violet sand ink rose teal`).

## Estrutura recomendada

Um sistema = um módulo; cada **visão** responde uma pergunta de quem vai assistir:

1. **Como uma requisição/pedido atravessa o sistema** (a visão principal; 6–8 passos)
2. **Processamento assíncrono** (filas, jobs, eventos, retries)
3. **Dados** (bancos, caches, réplicas, backups, o que é fonte da verdade)
4. **Falhas e resiliência** (o que cai, como detectamos, como recuperamos)
5. **Deploy e ambientes** (CI/CD, regiões, zonas, VPC)
6. **Estado atual × proposta** (o mesmo desenho com `ghost` e `proposal`)

Dentro de uma visão:
- **Passo 1 `overview`**: a cena final completa, todos os links, tráfego leve. O texto nomeia as peças em uma ou duas frases.
- **Passos seguintes**: **foco** — a mesma cena, com o que não importa no passo esmaecido; o tráfego mostra só o trecho do passo. Nada muda de lugar, então o público nunca se perde.
- **Último passo**: `decision` ou `recap` com um `panel` (decisões, pendências, números).
- **Toda caixa principal tem `inside`** (ver `inside.md`): o tour mostra o nível de serviço; o clique mostra a implementação.

## Padrão de foco (spotlight)

```jsonc
// passo 2: só cliente → gateway → API em foco
"entities": { "db": { "dim": 1 }, "broker": { "dim": 1 }, "worker": { "dim": 1 } },
"links":    { "w": { "dim": true }, "e": { "dim": true }, "k": { "dim": true } },
"flows":    [{ "route": ["c", "g"], "bounce": true, "rate": 1.6 }]
```
- `dim` (0–1) funciona em qualquer entidade e é animado; `dim: 0.6` = contexto ("ainda relevante, mas não o assunto").
- `dim: true` em link esmaece traço e rótulo.
- Como tudo herda do passo anterior, a cada passo você só acende o que entra e apaga o que sai do foco. No passo final, zere todos os `dim`.

## Fidelidade ao sistema real

- Leia o código/infra antes de desenhar: entrypoints, handlers, clientes de banco/fila, chamadas externas, `docker-compose`, Helm/Terraform, CI.
- Use os **nomes reais** (serviços, filas, tabelas, eventos, rotas) em rótulos e `<code>`.
- Números no HUD: só se vierem de medição (dashboards, logs) — senão, omita `metrics` ou diga no `summary` que são ilustrativos.
- `badge` na visão marca o recorte: `"badge": { "text": "estado atual · nov/2026", "icon": "calendar" }`.
- O que é suposição vai no texto ("assumindo 3 réplicas"); o que é proposta vai como `ghost` + capítulo `proposal`.
- `meta.credit` para o time/autor; `meta.tabs` com `href` pode apontar para o repositório, ADRs ou runbooks.

## Apresentando

Tela cheia no palco (botão ⤢), setas do teclado avançam, `R` repete o passo, `Espaço` pausa o tráfego, duplo clique dá zoom num detalhe. O HTML único pode ser anexado, publicado ou aberto offline na reunião; links diretos para um passo: `index.html#/fluxo-pedido/4`.
