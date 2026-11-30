# Esquema do curso

Um curso é um JSON (ou um `.mjs` com `export default {...}` — útil para gerar passos com código). O build resolve as conveniências abaixo e embute o resultado no HTML.

```jsonc
{
  "meta": { ... },                 // marca, idioma, abas, créditos
  "metricDefs": { ... },           // métricas próprias (além das embutidas)
  "legendDefs": { "req": "pedido" },// renomeia itens da legenda no curso todo
  "glossary": { "termo": "definição" }, // tooltip em <span class="term">termo</span>
  "insides": { "chave": { ... } },  // visões internas (ver inside.md); entidades usam "inside": "chave"
  "looks": ["./looks/x.mjs"],      // looks escritos para este curso (ver looks.md); entidades usam "look": "nome"
  "defs": { "entities": {}, "links": {} }, // templates globais (opcional)
  "modules": [ ... ],
  "lessons": [ ... ]               // array de lições (ou objeto { id: lição })
}
```

## meta

| Campo | Tipo | Uso |
|---|---|---|
| `id` | string | Prefixo do localStorage (progresso, tema). Gerado do título se omitido. |
| `mode` | `"course"` (padrão) \| `"docs"` \| `"story"` | `docs` = tour de arquitetura (`architecture-mode.md`); `story` = história das decisões, com `date`, `decision` e `sources` por passo (`story-mode.md`). |
| `chapters` | `{ chave: { label, tone } }` | Capítulos próprios (tons: `red blue green amber violet sand ink rose teal`). |
| `title` | string | `<title>`, OG, nome padrão da marca. |
| `description` | string | meta description / OG. |
| `locale` | `"pt-BR"` \| `"en"` \| `"es"` | Textos da interface, números, voz. |
| `currency` | ISO 4217 | Para métricas `format: "money"` (padrão USD). |
| `brand` | `{ name, highlight }` | `highlight` = trecho do nome com marca-texto verde. |
| `logo` | string SVG | Substitui o logo padrão (30×30, use `currentColor`). |
| `favicon` | URL/data-URI | Opcional. |
| `tabs` | `[{ label, icon, active?, href? }]` | Abas do topo. Sem `href` e não ativa → toast "em breve". Omitir = sem abas. |
| `credit` | `{ label, small?, url, icon? }` | Crédito no canto direito do topo. |
| `strings` | objeto | Sobrescreve textos da interface (chaves em `assets/runtime/app.js`, `STRINGS`). |
| `url`, `ogImage` | string | Tags Open Graph. |

## modules

```json
{ "id": "escala", "num": "01", "title": "Fundamentos de escala", "color": "green",
  "lessons": ["escalando-api", { "id": "cdn", "title": "CDN" }] }
```
- `color` da pasta: `sand green violet orange blue teal rose slate olive`.
- `num` é gerado (`01`, `02`…) se omitido.
- Uma lição listada que não existe em `lessons` aparece com cadeado e selo **Em breve**. Declare-a como `{ "id", "title" }`; um id solto sem lição gera aviso (provável erro de digitação).

## lição

```jsonc
{
  "id": "webhook-fila",            // vira a rota #/webhook-fila/1
  "title": "Do webhook ao worker",
  "summary": "Uma frase que promete o que a lição revela.",
  "minutes": 10,
  "level": "beginner" | "intermediate" | "advanced",   // opcional (omita em docs)
  "badge": { "text": "estado atual · nov/2026", "icon": "calendar" },  // tag extra no cabeçalho (opcional)
  "metrics": ["ack", "depth", "dups"],   // chips do HUD, em ordem
  "legend": ["msg", "res", ["poison", "mensagem envenenada"], "fail"],
  "goals": [{ "text": "Confirmar rápido e enfileirar", "step": 1 }],  // step é 0-based
  "defs": { "entities": {}, "links": {} },   // templates desta lição
  "steps": [ ... ]
}
```

## passo

```jsonc
{
  "short": "Enfileirar",           // rótulo na timeline (≤ 14 chars)
  "chapter": "technique",          // curso: setup problem technique solution tradeoff insight case recap
                                   // docs:  overview component flow data integration failure decision risk proposal
  "title": "Responda rápido, processe depois",
  "body": ["parágrafo 1 (HTML inline)", "parágrafo 2"],  // ou uma string
  "callout": { "kind": "insight", "text": "…", "title": "opcional" }, // insight | tip | warn | next
  "changes": ["+ Fila", "~ Resposta 6,2 s → 40 ms", "- Chamada direta ao LLM"],
  "metrics": { "ack": 40, "depth": 120 },
  "scene": { "entities": {}, "links": {}, "flows": [] },
  // qualquer modo (principalmente story):
  "date": "4 mar 2025",
  "decision": { "id": "ADR-003", "status": "accepted", "context": "…", "decision": "…", "alternatives": [{ "name": "…", "why": "…" }], "consequences": ["+ …", "- …"] },
  "sources": [{ "kind": "adr", "label": "ADR-003", "url": "…", "note": "…" }]
}
```

HTML permitido no `body`/`callout`: `<b>`, `<em>` (marca-texto), `<code>`, `<span class="term">termo</span>` (sublinhado + tooltip do glossário), `<ul><li>`, `<table>`. Um item do `body` que começa com tag de bloco (`<ul>`, `<table>`, `<p>`…) não é embrulhado em `<p>`.

`changes`: prefixo `+` (adicionou, verde), `~` (mudou, âmbar), `-`/`−` (removeu, vermelho).

## Herança entre passos (o que deixa o JSON curto)

Cada passo **começa com a cena e as métricas do passo anterior** e aplica só o que você escreve:

| Você escreve | Efeito |
|---|---|
| `"api": null` | remove a entidade (ou link) |
| `"api": "api"` | coloca a entidade do `defs` com esse nome |
| `"api": { "use": "api", "cpu": 0.9 }` | template + ajustes |
| `"api": { "cpu": 0.9 }` (sem `type`) | **patch**: altera só esses campos da entidade herdada |
| `"api": { "type": "block", ... }` | substitui por completo |
| `"links": { "h": { "fail": 0.3 } }` (sem `from`) | patch no link herdado |
| `"flows": [...]` | substitui todos os fluxos (omitir = herda; `[]` = para tudo) |
| `"metrics": { "dups": 0 }` | só essa métrica muda; as outras continuam |
| `"scene": { "reset": true, ... }` | começa do zero (cena vazia) |

Patch de `tags` substitui a lista inteira (`"tags": []` limpa). Patch de `cpu: -1` esconde o medidor. `dim` (0–1) em entidades e `dim: true` em links esmaecem o que está fora do foco do passo.

## Entidades (resumo — detalhes em entities.md)

Toda entidade tem `type` (padrão `block`) e posição: `x`, `y` (grade isométrica) **ou** `at: [col, row]` (grade alinhada à tela). `zone`/`crowd` usam retângulo `x0,x1,y0,y1` **ou** `at`/`x,y` + `size: [d, w]`. `panel` não tem posição (é ancorado num canto).

Atalhos: `"label": "Web\nServer"` em blocos vira duas linhas; `"tags": ["texto"]` vira `[{ "text": "texto" }]`.

## Links

```jsonc
"h": {
  "from": "prov", "to": "hook",          // ids de entidades da cena
  "pts": ["prov", [1, 6], "hook"],       // opcional: waypoints (ver layout.md)
  "via": "x" | "y" | "straight",         // se sem pts: roteamento automático em L (padrão "x")
  "label": "POST /webhook", "labelTone": "red", "labelIcon": "lock", "labelAt": 0.5,
  "heads": "end" | "both" | "none",
  "style": "solid" | "dashed" | "off" | "beat" | "cut" | "hot",
  "fail": 0.3                            // probabilidade de um pacote falhar ao chegar
}
```

## Fluxos (resumo — detalhes em flows.md)

```jsonc
{ "route": ["p", "h", "x"], "kind": "msg", "bounce": true, "hold": 1.2, "rate": 1.2, "speed": 1 }
{ "route": ["ul", ["a", "b", "c"], "tq"], "bounce": true, "rate": 4 }      // rodízio no 2º trecho
{ "routes": [{ "path": ["a"], "weight": 6 }, { "path": ["b"], "kind": "retry" }], "pick": "weights" }
{ "routes": [...], "fanout": true }       // um pacote em cada rota ao mesmo tempo
{ "route": ["e"], "pattern": ["msg", "msg", "poison"] }  // tipo alterna por pacote
```

## Métricas

Embutidas (rótulos traduzidos): `latency p50 p99` (ms), `throughput` (req/s), `errors` (%), `cost` (moeda/mês), `servers`, `uptime` (%), `util` (%), `hitRate` (%), `queue`.

Próprias, em `metricDefs`:
```json
"ack": { "label": "Resposta ao webhook", "icon": "timer", "format": "ms", "good": 500, "warn": 3000 }
```
- `format`: `ms` (vira `s` acima de 1000), `percent`, `rps`, `money`, `bytes`, `x` (multiplicador), `number` (padrão; com `unit` opcional).
- Nível: menor-é-melhor por padrão (`≤ good` verde, `≤ warn` âmbar, senão vermelho). `"higher": true` inverte. Valores texto: `"levels": { "sim": "good", "não": "bad" }`.
- Valor `null` mostra `—`. Strings aparecem como estão (`"—"`, `"80%"`, `"sim"`).
- Números animam (contagem) ao mudar e o chip pisca.

## Legenda

Itens embutidos: `req res slow heavy mine write kill msg poison push empty ping retry event fail`. Use `["kind", "rótulo"]` para trocar o texto numa lição, ou `legendDefs` para o curso todo. Mostre só os tipos que aparecem na lição.

## Erros e avisos do validador

Erros (bloqueiam o build): ids de `defs` inexistentes, link para entidade ausente no passo, rota com link inexistente, entidade sem posição, `goals.step` fora do intervalo, tipo desconhecido.
Avisos: `short` longo, corpo longo, rótulo de link longo, entidades sobrepostas/encostadas, muitas entidades/pílulas, mais de um `panel`, lição curta/longa demais, primeiro passo sem problema, último sem resumo.
