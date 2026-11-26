# Roteiro: como uma lição ensina

A forma de lição que funciona: **um problema concreto que dói → uma peça de cada vez → o custo de cada peça → o desenho completo**. O leitor deve conseguir prever o próximo passo pelo anterior.

## Arco padrão (6–12 passos)

| # | Capítulo | O que acontece na cena | O texto faz |
|---|---|---|---|
| 1 | `problem` / `setup` | O sistema mínimo funcionando (2–4 entidades) | Apresenta o cenário e o número que importa |
| 2 | `problem` | O mesmo sistema sob pressão: `heat`, `cpu` alto, pacotes `slow`, `fail`, multidão maior | Mostra o sintoma, sem dar a solução |
| 3–n | `technique` | **Uma** peça nova por passo (entra caindo e com destaque) | Explica a ideia e por que resolve |
| … | `tradeoff` | O custo da peça: algo cai (`dead`), fica caro, fica desatualizado; `panel` com números | Torna o trade-off explícito |
| … | `case` / `problem` | Um caso real que quebra a solução anterior | Motiva a próxima técnica |
| n−1 | `solution` | A arquitetura que resolve tudo | Amarra |
| n | `recap` | Cena final + `panel` resumo | Lista o que ficou; uma frase de transferência ("o mesmo desenho serve para…") |

Variações: **antes/depois** (refatoração, migração — passos alternam estado antigo e novo), **incidente** (linha do tempo: tudo ok → falha → detecção → mitigação → correção → postmortem), **tour de fluxo** (cada passo avança o "cursor" do processo: só os links já percorridos ficam ativos, o resto `off`), **comparação** (mesma cena, duas estratégias em passos lado a lado, HUD mostra a diferença).

## Escrevendo cada passo

- **Título** = a afirmação do passo, não o nome do componente. "Responda rápido, processe depois" > "Fila".
- **Parágrafo 1** = o que mudou e por quê. **Parágrafo 2** = o que observar na cena ("Observe os pacotes…") ou a consequência.
- Frases curtas, voz ativa, segunda pessoa quando ajudar. Termos novos em `<span class="term">` na primeira aparição (com definição no `glossary`). Comandos, rotas, nomes técnicos em `<code>`. Um número-chave em `<b>`.
- **Callout**: `insight` (o princípio geral, a frase que a pessoa vai lembrar), `tip` (prática recomendada, heurística), `warn` (pegadinha, risco), `next` (gancho para o próximo passo/lição). No máximo um por passo; pule quando não acrescentar nada.
- **changes**: 1–3 linhas, cada uma uma mudança verificável na cena ou no HUD (`~ Latência 1400 → 180 ms`).
- **short**: um substantivo ou verbo curto ("Pico", "Cache", "DLQ", "Idempotência").

## Métricas que contam a história

Escolha 3–5 que **mudam** ao longo da lição e cujo movimento é a lição:
- performance: latência (p50/p99), vazão; confiabilidade: erros, perdidas, duplicadas, disponibilidade; custo: US$/mês, nº de servidores; filas: profundidade, idade da mensagem mais antiga; dados: taxa de acerto do cache, atraso da réplica.
- Use `null` (—) antes de a métrica existir na história (ex.: taxa de acerto antes do cache).
- Defina `good`/`warn` para que a cor do chip conte a história junto com o número.
- Valores plausíveis e coerentes entre si (latência total = soma das partes; custo cresce com máquinas). Se citar um número no texto, ele deve bater com o HUD.

## Metas (`goals`)

4–5 itens no formato "o que a pessoa vai saber", cada um apontando para o passo (0-based) em que é ensinado. Eles vão sendo marcados enquanto a pessoa avança — servem de mapa e de recompensa.

## Anti-padrões

- Passo que adiciona 3 componentes de uma vez (o leitor não sabe para onde olhar).
- Cena que não muda entre dois passos (então o texto devia estar num passo só).
- Texto que descreve o diagrama em vez de explicar o porquê.
- Fluxos sem significado (pacotes andando onde nada está sendo ensinado) — tráfego deve mostrar a mecânica do passo.
- Métricas decorativas que nunca mudam.
- Jargão sem `term`/glossário; siglas sem expandir na primeira vez.
- Começar pela solução ("Hoje vamos aprender Kafka") em vez do problema que ela resolve.

## Do repositório para a lição (quando o material é código)

1. Identifique o caminho principal (entrada → processamento → armazenamento → saída) lendo rotas/handlers, filas, clientes de banco, chamadas externas, `docker-compose`/IaC.
2. Escolha a pergunta da lição (ex.: "o que acontece quando chega um pedido?").
3. Mapeie cada componente real para uma entidade e cada chamada para um link; mantenha nomes reais nos rótulos.
4. Roteirize a jornada de uma requisição/mensagem como passos; use `case` para falhas que o código trata (retries, timeouts, DLQ).
5. Não desenhe o que não está no código; marque suposições no texto ("supondo 3 réplicas").
