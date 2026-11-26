# Tráfego: fluxos, pacotes e estilos de link

Fluxos começam **depois** que a transição do passo termina, e cada passo substitui (ou herda) a lista inteira.

## Campos de um fluxo

| Campo | Padrão | Efeito |
|---|---|---|
| `route` | — | lista de ids de links percorridos em sequência. Um item pode ser uma lista (`["a","b","c"]`) = alternativas escolhidas em rodízio (ou por `weights`) |
| `routes` | — | rotas completas alternativas: `[{ "path": [...], "kind"?, "weight"? }]` |
| `pick` | rodízio | `"weights"` sorteia pelas `weight` (em `routes`) ou por `weights: [..]` (alternativas em `route`) |
| `fanout` | false | com `routes`: dispara um pacote em **todas** as rotas de uma vez (pub/sub, replicação) |
| `kind` | `req` | aparência do pacote (tabela abaixo) |
| `pattern` | — | lista de kinds alternados a cada pacote (`["msg","msg","poison"]`) |
| `rate` | 1 | pacotes por segundo |
| `speed` | 1 | multiplicador de velocidade (base 155 px/s; `heavy` ×0.7, `ping` ×0.85, `slow` ×0.32) |
| `bounce` | false | ao chegar no fim, volta pelo mesmo caminho como **resposta** (fica verde) |
| `hold` | 0 | segundos parado no destino antes de voltar (pulsando) — processamento lento, espera de I/O |

Entre trechos o pacote some por 0,16 s e reaparece no início do próximo link (pode "pular" de uma entidade a outra — útil para zona → entidade).

Falhas: `"fail": 0.3` **no link** faz 30% dos pacotes explodirem (X vermelho) ao chegar ao fim desse link. Pacotes que completam a rota fazem um anel verde.

## Tipos de pacote (`kind`) e legenda

| kind | Visual | Use para |
|---|---|---|
| `req` | bolinha laranja (volta verde) | requisição comum |
| `res` / `push` | bolinha verde | resposta, push do servidor |
| `slow` | bolinha âmbar, lenta | requisição lenta, fila, timeout iminente |
| `heavy` | quadrado laranja grande | upload, query pesada, batch |
| `mine` | bolinha lilás | "a requisição do leitor/da Alice" acompanhada no meio das outras |
| `write` | quadradinho escuro | escrita, replicação, log |
| `msg` | quadrado âmbar | mensagem/evento numa fila |
| `poison` | quadrado vermelho | mensagem envenenada, ataque, dado vazado |
| `empty` | bolinha clara | resposta vazia, payload criptografado/ilegível |
| `ping` | anel verde pequeno | health check, heartbeat |
| `kill` | anel vermelho | invalidação, cancelamento |
| `retry` | bolinha âmbar | nova tentativa |
| `event` | bolinha azul | evento de domínio |

Na lição, `legend` deve listar só os tipos que aparecem, mais `fail` se houver falhas.

## Estilos de link

| style | Visual | Use para |
|---|---|---|
| `solid` (padrão) | traço contínuo, desenha-se ao aparecer | conexão ativa |
| `dashed` | tracejado | assíncrono, replicação, opcional |
| `off` | cinza tracejado, seta apagada | desativado, fora do rodízio, cache "lembrado" |
| `beat` | pontilhado verde | heartbeat / health check contínuo |
| `cut` | vermelho tracejado | conexão rompida, partição de rede |
| `hot` | laranja grosso | caminho crítico / gargalo |

Trocar o `style` entre passos (patch `{ "style": "off" }`) anima a mudança de cor.

## Padrões úteis

- **Requisição/resposta**: `{ "route": ["u","q"], "bounce": true, "rate": 1.4 }`
- **Saturação**: aumente `rate`, `kind: "slow"`, `fail` no link de entrada, `heat` + `cpu: 0.97` no servidor.
- **Balanceamento**: `{ "route": ["in", ["a","b","c"], "db"], "bounce": true, "rate": 4 }`
- **Servidor fora do rodízio**: remova-o das alternativas e marque o link `style: "off"`.
- **Cache-aside com acerto 85%**: `routes` com pesos 6/6/6 para o cache e 3 para o banco, `pick: "weights"`.
- **Fila acumulando**: produtor com `rate` alto + `queue` com `n` crescendo entre passos; consumidores com `hold`.
- **Pub/sub**: `{ "routes": [{ "path": ["t1"] }, { "path": ["t2"] }, { "path": ["t3"] }], "fanout": true, "kind": "event" }`
- **Mensagem envenenada indo para DLQ**: `pattern` no produtor + fluxo separado `{ "route": ["d"], "kind": "poison", "rate": 0.35 }`.
- **Escrita + replicação**: dois fluxos, `write` para o principal e `write` no link tracejado de replicação.
