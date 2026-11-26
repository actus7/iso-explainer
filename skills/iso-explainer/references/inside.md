# Por dentro: clicar numa caixa e ver como ela funciona

Qualquer `block`, `db`, `device` ou `crowd` pode ter `inside`. No palco ela ganha uma **lupa** pulsando, fica clicável (mouse, toque, Enter) e aparece em "Ver por dentro" no painel do passo. Ao clicar, a câmera mergulha na caixa e abre a visão interna sobre a área central (tela cheia no celular). `Esc` fecha; `←`/`→` navegam os passos internos.

Duas profundidades, dois tipos de visão interna:

| Tipo | Quando usar | Como |
|---|---|---|
| **Nativa** (`steps` / `scene`) | a peça é ela mesma um pequeno sistema: componentes internos, camadas, filas internas, o loop de um worker, controller → service → repository | mini-diagrama do próprio motor, com passos, texto, legenda e métricas próprias |
| **Figura** (`html` / `svg`) | a peça é um **mecanismo**: algoritmo, estrutura de dados, máquina de estados física — token bucket, consistent hashing, LSM tree, circuit breaker, B-tree, backoff | uma figura interativa autocontida, de preferência feita com a skill **anatomy** |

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

## Figuras com a skill anatomy

[anatomy](https://github.com/wheresryan22/anatomy) (MIT) é uma skill irmã que constrói figuras isométricas interativas de mecanismos — "explica uma ideia construindo-a como um objeto que funciona". Elas encaixam como visão interna:

1. Instale: `npx skills add wheresryan22/anatomy -g`
2. Para cada mecanismo, invoque-a pedindo **HTML autônomo**, no tema claro, com a mesma ideia do passo. Ex.: `/anatomy explain how a token bucket rate limiter works, interactive, standalone HTML, light theme` (no Codex: `$anatomy`).
3. Garanta que o HTML é **autocontido** (CSS, JS, imagens e fontes embutidos): ele roda num `iframe srcdoc` isolado e não consegue carregar arquivos vizinhos. Se a figura tiver variante escura, passe-a em `htmlDark`; senão o iso-explainer avisa a página via `data-theme="dark"` no `<html>` dela.
4. Salve em `figures/` ao lado do curso e referencie em `inside.html`. O build embute o arquivo no `index.html` final.
5. `snapshot.mjs` não fotografa dentro das visões internas; abra uma de cada no navegador para conferir.

`examples/figures/token-bucket.html` é uma figura feita à mão no mesmo espírito, só para o exemplo rodar sem o anatomy instalado.

`svg` funciona igual para figuras estáticas (`"svg": "figures/lsm.svg"`), centralizadas e escaladas para caber.

## Boas práticas

- **Docs e história: toda caixa principal abre.** Quem assiste clica em tudo; uma caixa que não responde parece defeito. O validador avisa componentes sem `inside` nesses modos, e clicar numa caixa sem visão interna mostra um aviso em vez de não fazer nada.
- **Curso:** dê `inside` às peças cujo mecanismo é o assunto (balanceador, cache, webhook…), não a todas.
- 2–4 passos por visão interna bastam; reutilize a mesma chave de `insides` quando a mesma peça aparece em vários lugares (o tour e a história do mesmo sistema podem compartilhar todas).
- O primeiro passo da visão interna deve conectar com o de fora: os mesmos nomes (a "Fila" de dentro é a mesma do diagrama principal).
- No modo docs, a visão interna é onde mora o detalhe de implementação (nomes de funções, tabelas, chaves); o diagrama principal fica no nível de serviço.
- No modo story, uma visão interna pode mostrar o mecanismo que a decisão introduziu (ex.: o token bucket que entrou com o ADR de rate limit).
