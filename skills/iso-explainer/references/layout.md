# Layout: coordenadas, receitas e roteamento

## Layout automático (padrão)

Entidade sem `x`/`y` (em `defs`, em `insides.*.defs` ou inline num passo) é posicionada no build por `scripts/lib/layout.mjs`:

- **Colunas pelo fluxo.** A coluna é a distância a partir da origem do fluxo, seguindo os `links` (as entidades que ninguém chama). Ciclos de ida e volta não esticam a cena: a volta vira um link de retorno.
- **Folhas ao lado.** Banco, cache ou chave que só fala com um componente central (3 ou mais vizinhos) fica na coluna dele, logo abaixo. Até 2 por componente; com mais, viram uma coluna (fan-out).
- **Ordem** dentro da coluna por baricentro dos predecessores, para descruzar links.
- **Faixas.** Fluxos longos quebram em faixas de até 6 colunas, em serpentina; o número de colunas é o que dá o maior zoom num palco 16:10.
- **Espaçamento** pelo maior objeto: cerca de 210 px entre colunas (cabe um rótulo de link) e 133 px entre linhas (objeto + plaqueta). Links sem rota viram `via: "straight"`.

Ou seja: declare **o que existe e quem fala com quem**; para o layout, a ordem e a direção dos `links` importam. Entidades com `x`/`y` (e `zone`, `crowd`, `queue`, `panel`) mantêm a posição escrita, então dá para fixar só uma peça. Misturar as duas coisas exige cuidado: o layout não desvia das peças fixas, e o `validate` avisa quando elas colidem.

## Sistema de coordenadas

Projeção dimétrica 2:1. Uma unidade de grade = losango de 28 × 14 px.

```
tela X = 14·(x + y)        tela Y = 7·(x − y) − z
```

```
              +y  ↗
                /
   (tela) ←── ● ──→
                \
              +x  ↘
```

- **+x anda para baixo-direita (↘)**, **+y anda para cima-direita (↗)**.
- Pontos com `x = y` ficam na linha horizontal do centro; aumentar `x` e `y` juntos anda para a direita.
- Profundidade: quem tem `x − y` maior fica **na frente** (mais embaixo na tela).
- Alternativa alinhada à tela: `at: [col, row]` → `x = col + row`, `y = col − row`. `col` = 28 px para a direita, `row` = 14 px para baixo. Use `at` quando pensar "à direita / abaixo"; use `x,y` quando quiser linhas sobre os eixos isométricos (o visual característico). Os exemplos usam `x,y`.

Tamanhos na tela: `block` `s:4` ocupa ~112 px de largura e ~102 px de altura (losango 56 + `h` 46). `db` `r:1.7` ~ 68 px de largura. `crowd` 9×9 ~ 252 px. `device` 6×6 ~ 170 px.

## Espaçamento

- Centro a centro ao longo de um eixo: **9 unidades** entre blocos `s:4` (folga de 5), **7–8** para blocos `s:3.2–3.6` numa fileira.
- Medidor/pílulas sobem ~26 px por item acima do bloco: numa fileira ↗ (eixo y) os medidores do bloco de trás encostam no da frente com espaçamento < 7 — use 8, ou `pills: "below"`, ou tire o `cpu` quando não for o assunto.
- Rótulos de link precisam de ~60–90 px de trecho livre: links com menos de 6 unidades visíveis quase sempre empurram o rótulo para cima de algo.
- O validador avisa quando footprints encostam (< 1.5 unidade de folga).

## Receitas (coordenadas testadas)

**1. Pipeline linear ↘ (ao longo de x)** — leitura natural da esquerda-cima para a direita-baixo.
```
phone (-12,0) → prov (-3,0) → hook (6,0)        links automáticos (alinhados → retos)
```

**2. Virada ↗ (continua ao longo de y)** — forma o "V" que dá ritmo à composição.
```
hook (6,0) → broker (6,9) → workers (·,18) → ai (6,27)
```

**3. Fan-out com barramento (1 → N, fileira ao longo de y)**
```json
"lb":   { "x": -4, "y": 6 },
"apiA": { "x": 6, "y": -2 }, "apiB": { "x": 6, "y": 6 }, "apiC": { "x": 6, "y": 14 },
"a": { "from": "lb", "to": "apiA", "pts": ["lb", [1, 6], [1, -2], "apiA"] },
"b": { "from": "lb", "to": "apiB" },
"c": { "from": "lb", "to": "apiC", "pts": ["lb", [1, 6], [1, 14], "apiC"] }
```
O ramo central é reto; os laterais seguem até a junção (x=1), descem/sobem pelo eixo y e entram pelo lado.

**4. Fan-out com barramento (fileira ao longo de x)**
```json
"broker": { "x": 6, "y": 9 },
"w1": { "x": -1, "y": 18 }, "w2": { "x": 6, "y": 18 }, "w3": { "x": 13, "y": 18 },
"c1": { "from": "broker", "to": "w1", "pts": ["broker", [6, 13.5], [-1, 13.5], "w1"] },
"c3": { "from": "broker", "to": "w3", "pts": ["broker", [6, 13.5], [13, 13.5], "w3"] }
```
Fan-in (N → 1) é o espelho: `["w1", [-1, 22.5], [6, 22.5], "ai"]`.

**5. Zona em volta de uma fileira** (camada, cluster, VPC)
```json
"tier": { "type": "zone", "x0": 3, "x1": 9, "y0": -6.5, "y1": 17.5, "label": "camada de API" }
```
Margem de ~3 unidades em volta dos footprints; deixe **~4 unidades livres na borda `y0`**, onde o rótulo corre. Um link `from: "tier"` sai da borda da zona — um link só representa "todas as instâncias".

**6. Saídas paralelas de uma zona** (cache / banco / réplica)
```json
"cache":   { "x": 17, "y": -5 },  "k":  { "from": "tier", "to": "cache",   "via": "y" },
"db":      { "x": 17, "y": 6 },   "tq": { "from": "tier", "to": "db" },
"replica": { "x": 17, "y": 16 },  "r":  { "from": "tier", "to": "replica", "via": "y" },
"rep": { "from": "db", "to": "replica", "style": "dashed" }
```
Com `via: "y"` o canto fica dentro da zona, então as três linhas saem paralelas pela borda.

**7. Multidão → entrada**
```json
"users": { "type": "crowd", "x0": -19, "x1": -10, "y0": 1.5, "y1": 10.5, "count": 5 },
"lb":    { "x": -4, "y": 6 }       // mesmo y do centro da multidão → link reto
```

**8. Dependência lateral** (side-car, chave de idempotência, DLQ): coloque-a a 7–10 unidades, fora do eixo principal, com link reto ou em L. Ex.: `dlq (16,9)` ao lado de `broker (6,9)`; `keys (21,14)` com link em L de `w3 (13,18)`.

## Roteamento de links

Sem `pts`, o link é roteado sozinho em L **sobre os eixos isométricos**:
- `via: "x"` (padrão): anda em x até `to.x`, depois em y → canto `(to.x, from.y)`.
- `via: "y"`: anda em y primeiro → canto `(from.x, to.y)`.
- Origem e destino alinhados num eixo → reto. `via: "straight"` força diagonal direta (use pouco; quebra o visual isométrico).

Cuidado: o canto automático pode cair **em cima de outra entidade** (ex.: de `lb` para `apiA` com `apiB` no canto). Aí use `via: "y"` ou `pts` com junção.

Waypoints em `pts` (todos resolvidos para o centro das entidades):
- `"id"` — centro da entidade
- `"id+2"` / `"id-1.5"` — centro deslocado nos dois eixos
- `["idA", "idB"]` — x de A, y de B (cantos alinhados a entidades)
- `["id+3", 4]`, `[1, 6]` — misturas e números

O traço é recortado no contorno da origem e do destino (setas encostam na borda), e as quinas são arredondadas.

## Rótulos de link

Posicionados automaticamente: o motor testa ~40 posições ao longo do link (dos dois lados, perto e longe) e escolhe a que menos colide com corpos, pílulas, outros rótulos e linhas. `labelAt` (0–1) muda o ponto preferido. Se o snapshot acusar sobreposição: encurte o texto, alongue o link, afaste a entidade vizinha ou mova o `labelAt`.

## Câmera

- Cada passo é enquadrado automaticamente (zoom máx. 1.6, mín. 0.3, margem 16 px).
- Os planos da lição inteira são pré-calculados em sequência: se o conteúdo novo ainda cabe no enquadramento anterior, **a câmera não se mexe** (sem tremedeira entre passos).
- Com `panel`, o motor procura o canto livre e afasta/encolhe o diagrama até o cartão não cobrir nada.
- Composições muito largas ficam pequenas: mire numa proporção ~16:9 a 2:1 para a cena final. Pipelines longos ficam melhores dobrados em "V" (receitas 1+2) do que numa diagonal só.
- O leitor pode dar zoom (Ctrl/⌘+roda, duplo clique, pinça), arrastar e voltar com `0`.

## Checklist de layout

1. Desenhe a cena **final** primeiro; passos anteriores só removem/mudam estado.
2. Eixo principal em ↘ ou ↗; ramificações perpendiculares.
3. Nenhum canto automático passando por outra entidade.
4. Espaço acima de blocos com medidor/tags.
5. Rode `validate` (geometria) e `snapshot` (rótulos, HUD, cortes).
