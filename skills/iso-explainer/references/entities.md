# Entidades

Coordenadas em unidades da grade isométrica (ver `layout.md`). Todos os campos numéricos são interpolados nas transições — mudar `cpu`, `h`, `s`, `count`, `n`, `x`, `y`, `dead`, `heat` entre passos gera animação.

Campos comuns: `inside` (chave de `course.insides` ou objeto: torna a caixa clicável com visão interna — ver `inside.md`), `opacity` (0–1), `lift` (px para cima; entra com `lift` alto e cai), `dim` (0–1, esmaece para tirar do foco — animado), `tags` (pílulas: `{ text, tone, icon }`).
Tons de pílula (`tone`): `paper` (padrão) `red` `green` `amber` `violet` `blue` `gray`.

## block — serviço, componente, etapa

Um **objeto** que faz o papel do componente (cancela, esteira, rack, prensa…) sobre um plinto na cor da entidade, com o nome numa plaqueta abaixo — ou, com `"look": "box"` / glyph sem look, a caixa isométrica clássica (gradiente, bisel, nome no topo). Catálogo: `references/looks.md`.

| Campo | Padrão | Notas |
|---|---|---|
| `x`, `y` | — | centro |
| `s` | 4 | lado do quadrado (use `d` × `w` para retângulo: `d` ao longo de x, `w` ao longo de y) |
| `h` | 46 | altura em px (34–60) |
| `color` | `blue` | `blue orange green yellow purple teal rose gray slab` |
| `glyph` | `server` | `server`, `balancer` (desenhos próprios) ou **qualquer ícone Lucide** do subconjunto (`icons.js`): `database zap webhook bot brain inbox archive message-circle shield lock key-round cloud globe cpu git-branch package rocket workflow terminal code smartphone mail bell credit-card wallet shopping-cart search funnel scale timer activity gauge …` ou `""` para nenhum |
| `label` | `[]` | 1–2 linhas (`["Web","Server"]` ou `"Web\nServer"`) |
| `sub` | `""` | linha menor abaixo (`"16 vCPU"`, `"≈ 6 s"`) |
| `cpu` | -1 | 0–1 mostra o medidor (verde < 60%, âmbar < 85%, vermelho); -1 esconde |
| `meterIcon` | `cpu` | ícone do medidor (`hard-drive`, `memory-stick`, `gauge`…) |
| `heat` | 0 | 0–1 brilho vermelho pulsante (sobrecarga) |
| `dead` | 0 | 1 = acinzentado com X vermelho (fora do ar) |
| `dim` | 0 | 1 = esmaecido (fora de foco) |
| `pills` | `above` | `below` coloca medidor/tags embaixo (bom para blocos no topo da cena) |
| `radius` | 9 | arredondamento |
| `look` | pelo `glyph` | `gateway queue server balancer worker database cache external dlq scheduler llm webhook storage search auth monitor stream config controller service repository validator middleware adapter`, um look do curso (`"looks"`) ou `box` (cubo clássico) |
| `items` | 3 | bandejas na `queue` / cartas na `dlq` (0–6) |

Convenções de cor: azul = serviços/apps; laranja = borda/entrada (balanceador, gateway); amarelo = cache/fila/broker; roxo = workers/dados; verde = sucesso/saudável/armazenamento auxiliar; rosa = externo/terceiro/alerta (DLQ); cinza = dependência externa lenta (LLM, API de terceiro); teal = réplica/secundário.

## device — quem usa

`form`: `laptop` (padrão) ou `phone`. `w`, `d` (6×6) tamanho da base. `label` vira pílula com ícone `user` (troque com `labelIcon`). `tags` ficam empilhadas acima da tela (ex.: URL digitada, "página pronta · 155 ms").

## db — banco, armazenamento

Por padrão o look `database` (pilha de pratos com braço e medidor de vidro; `"look": "box"` volta ao cilindro). `r` (1.7) raio em unidades, `h` (38) altura px, `color` (`purple`), `glyph` (`database`; ex. `key-round`, `hard-drive`, `archive`), `label` (pílula à direita), `cpu` aqui é **nível de preenchimento** (uso de disco/carga), `heat`, `dead`, `tags`.

## crowd — usuários, clientes, tráfego

Laje com pessoinhas coloridas. Retângulo `x0,x1,y0,y1` (ou `at`/`x,y` + `size:[d,w]`). `count` = quantas pessoas (animável: 5 → 18 mostra crescimento). Capacidade: 9×9 unidades ≈ 25 pessoas; 7×7 ≈ 9. `label` (pílula com ícone `users`).

## queue — fila visual

Bolinhas enfileiradas. `x`, `y` = cabeça da fila (obrigatórios: o layout automático não posiciona `queue`); `n` = quantidade (fracionário anima a entrada); `dir` direção na grade (`[0,-1]` = ao longo de −y); `gap` espaçamento; `color`. Use junto de um `block` "Fila"/broker para mostrar backlog crescendo e esvaziando.

## zone — fronteira, região, camada

Retângulo tracejado no chão com rótulo em caixa-alta seguindo a borda. `x0,x1,y0,y1` ou `x,y` + `size`. `tone` muda o preenchimento. Use para VPC, região, "camada de API", cluster, ambiente. Links podem sair/chegar numa zona (recortam na borda) — ótimo para "a camada inteira fala com o banco" com um link só.

## ghost — planejado, removido, hipotético

Wireframe tracejado. `x`, `y`, `s` (6), `h` (90), `label` (pílula cinza). Use para "aqui entraria um segundo datacenter", "o servidor que não existe mais".

## panel — cartão de informações

Não tem posição: é ancorado no canto do palco que não cobre nada (o motor escolhe `tr`, `br`, `tl` ou `bl` e reduz o zoom se preciso; force com `corner`). Em telas estreitas vai para dentro do painel de texto. **Um por cena.**

```json
{ "type": "panel", "title": "Onde foi o tempo", "icon": "timer",
  "lines": ["DNS            20 ms", "**handshake**  60 ms", "= total       155 ms", "! 130 ms esperando rede", "# comentário discreto"],
  "bars": [{ "label": "2 vCPU", "value": 0.1, "note": "$120", "tone": "green" },
           { "label": "fila", "from": 0.2, "to": 0.7, "note": "50%", "tone": "amber" }],
  "w": 260 }
```
Linhas: `= ` faixa verde, `! ` faixa vermelha, `# ` comentário cinza, `**negrito**`. Alinhe colunas com espaços (a fonte é monoespaçada). `bars.tone`: `green amber red gray violet blue`. Troca de conteúdo entre passos anima (o cartão redimensiona e faz crossfade).

## Ícones disponíveis

`assets/runtime/icons.js` tem ~230 ícones Lucide (ISC). Para listar: `node -e "import('SKILL_DIR/assets/runtime/icons.js').then(m=>console.log(Object.keys(m.ICONS).join(' ')))"`. Nome desconhecido cai em `box`. Para adicionar ícones, copie os nós de `lucide-static/icon-nodes.json` para `icons.js`.
