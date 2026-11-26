# Por dentro: clicar numa caixa e ver como ela funciona

Qualquer `block`, `db`, `device` ou `crowd` pode ter `inside`. No palco ela ganha uma **lupa** pulsando, fica clicável (mouse, toque, Enter) e aparece em "Ver por dentro" no painel do passo. Ao clicar, a câmera mergulha na caixa e abre a visão interna sobre a área central (tela cheia no celular). `Esc` fecha; `←`/`→` navegam os passos internos.

Duas profundidades, dois tipos de visão interna:

| Tipo | Quando usar | Como |
|---|---|---|
| **Nativa** (`steps` / `scene`) | a peça é ela mesma um pequeno sistema: componentes internos, camadas, filas internas, o loop de um worker, controller → service → repository | mini-diagrama do próprio motor, com passos, texto, legenda e métricas próprias |
| **Figura** (`html` / `svg`) | a peça é um **mecanismo**: algoritmo, estrutura de dados, máquina de estados física — token bucket, consistent hashing, LSM tree, circuit breaker, B-tree, backoff | uma figura interativa autocontida, construída com `assets/figure/figure.mjs` (kit do anatomy embutido) |

## Declaração

Defina uma vez em `course.insides` e referencie pela chave (recomendado), ou escreva o objeto direto na entidade:

```jsonc
"insides": {
  "rate-limit": {
    "title": "Rate limit: token bucket",
    "summary": "Cada cliente tem um balde com 10 fichas… (aparece como legenda abaixo da figura)",
    "html": "figures/token-bucket.html",          // caminho relativo ao arquivo do curso; embutido no build
    "htmlDark": "figures/token-bucket.dark.html"  // opcional
  },
  "worker-loop": {
    "title": "O loop do worker de cobrança",
    "legend": ["msg", "res", "write", "retry"],
    "metrics": [],                                 // opcional, mostrados como mini-chips
    "defs": { "entities": { … }, "links": { … } }, // mesmos recursos de uma lição
    "steps": [ { "short": "Job", "chapter": "component", "title": "…", "body": ["…"], "scene": { … } } ]
  }
},
"lessons": [{ … "defs": { "entities": {
  "gw":     { "type": "block", …, "inside": "rate-limit" },
  "worker": { "type": "block", …, "inside": "worker-loop" }
}}}]
```

- `scene` sozinho (sem `steps`) = visão interna de um passo só.
- Passos internos seguem as mesmas regras (herança, `defs`, `dim`, fluxos, capítulos). Mantenha **3–6 passos**; é um zoom, não uma lição nova.
- Uma visão interna nativa pode ter entidades com `inside` de novo (até 2 níveis); o título mostra a trilha ("Worker / Handler / por dentro").
- O `inside` é herdado entre passos como qualquer campo; `"inside": null` num patch remove.

## Figuras: o mecanismo como objeto

Uma figura explica o mecanismo **construindo-o como um objeto real que funciona** (a ideia vem da skill [anatomy](https://github.com/wheresryan22/anatomy), MIT, cujo kit está embutido nesta skill). O token bucket vira um tubo de fichas com dispensador e catraca; um circuit breaker, um disjuntor com alavanca; uma LSM tree, prateleiras que se compactam. Regras e receitas: `references/figure-craft.md`.

Fluxo (sem instalar nada além desta skill):

1. Copie `examples/figures/token-bucket.build.mjs` para `figures/<nome>.build.mjs` ao lado do curso e troque o import para `SKILL_DIR/assets/figure/figure.mjs`.
2. Escreva o **modelo verdadeiro** (taxas, capacidades, limiares) e invente o objeto cujo movimento é o modelo. Faça a lista de peças (40–80) antes da geometria.
3. Desenhe a arte estática com o kit (`kit.slabOf`, `kit.cylinder`, `kit.topTicks`…) e os pintores (`paint.solid`, `paint.glass`, `paint.beam`, `paint.screw`…), de trás para frente; deixe `<g id="…"></g>` para as partes vivas.
4. Escreva o `live` (roda na página com o kit e os pintores no escopo, mais `P`, `put(id, svg)`, `readout(texto)`, `loop(fn)`, `reduced`, `onTheme(fn)` e `$`). Um modelo puro, um `draw()` que chama `put`, e `loop((dt) => { …; draw(); })`.
5. `node figures/<nome>.build.mjs` gera `figures/<nome>.html`; referencie em `inside.html`. O build do curso embute o arquivo.
6. Confira: `snapshot.mjs … --insides` fotografa cada visão interna aberta; leia os PNGs nos dois temas.

O que a página da figura já faz: cartão compacto que cabe no diálogo (Fig n, título, dica, leitura ao vivo, controles, legenda), paleta do palco, **tema seguindo o host sem recarregar** (hex minúsculo segue o tema, MAIÚSCULO fica fixo, a mesma regra do palco), pausa fora da tela, uma pose parada com `prefers-reduced-motion`.

Contrato host ↔ figura (vale para qualquer HTML embutido, inclusive figuras feitas com o anatomy instalado à parte):
- a figura roda num `iframe` com `sandbox="allow-scripts"` (sem acesso à página);
- o host injeta uma ponte que põe `data-theme="light|dark"` no `<html>` (e no `<body class="iso">` de páginas do anatomy) e o atualiza por `postMessage({ isx: 'theme', dark })` quando o tema muda; `htmlDark`, se existir, ainda troca o documento inteiro;
- `Esc` dentro da figura fecha a visão interna;
- `height` (px) fixa a altura do quadro; sem ele a figura ocupa o espaço disponível;
- `#/lição/passo/<id-da-caixa>` abre a visão interna direto (link compartilhável).

`svg` funciona igual para figuras estáticas (`"svg": "figures/lsm.svg"`); também roda isolado em iframe, centralizado e escalado para caber.

## Boas práticas

- **Docs e história: toda caixa principal abre.** Quem assiste clica em tudo; uma caixa que não responde parece defeito. O validador avisa componentes sem `inside` nesses modos, e clicar numa caixa sem visão interna mostra um aviso em vez de não fazer nada.
- **Curso:** dê `inside` às peças cujo mecanismo é o assunto (balanceador, cache, webhook…), não a todas.
- 2–4 passos por visão interna bastam; reutilize a mesma chave de `insides` quando a mesma peça aparece em vários lugares (o tour e a história do mesmo sistema podem compartilhar todas).
- O primeiro passo da visão interna deve conectar com o de fora: os mesmos nomes (a "Fila" de dentro é a mesma do diagrama principal).
- No modo docs, a visão interna é onde mora o detalhe de implementação (nomes de funções, tabelas, chaves); o diagrama principal fica no nível de serviço.
- No modo story, uma visão interna pode mostrar o mecanismo que a decisão introduziu (ex.: o token bucket que entrou com o ADR de rate limit).
