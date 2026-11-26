# Design system

Linguagem visual: **papel quente + tinta escura + pastéis isométricos + sombras duras deslocadas**, tudo em fonte monoespaçada. Parece um caderno técnico bem desenhado, não um dashboard SaaS.

## Princípios

1. **Tinta** (`#1d1b18`) contorna tudo que é interativo ou importante: blocos, pílulas, botões primários, chips de capítulo.
2. **Sombra dura** (`1.5px 2.5px 0` na cor da tinta) em vez de sombras difusas para elementos "clicáveis"/destacados; sombras difusas suaves só para cartões e para objetos no palco.
3. **Pastéis com gradiente** (topo mais claro que a lateral) no palco; cores de interface são as mesmas famílias em versão chapada.
4. **Uma fonte**: JetBrains Mono 400–800, ligaduras desligadas, números tabulares no HUD. Hierarquia por peso e tamanho, não por família.
5. **Textura**: ruído fractal a 5% sobre o papel e grade isométrica que some nas bordas do palco (máscara radial).
6. **Movimento com significado**: entra = cai com bounce; sai = afunda e some; muda = interpola; novo = halo verde no chão; valor mudou = chip pisca e conta.

## Tokens (claro → escuro)

| Token | Claro | Escuro | Uso |
|---|---|---|---|
| `--paper` | `#f4ebe0` | `#211e1a` | fundo da janela |
| `--sheet` | `#f9f2e8` | `#28241f` | folha central |
| `--card` | `#f8f0e6` | `#26231e` | cartões |
| `--stage` | `#faf3e9` | `#2a2621` | palco |
| `--raised` | `#fbf7f1` | `#2e2a24` | botões secundários, pílulas de HUD |
| `--line` / `--line-strong` | `#ddd3c5` / `#c6bbac` | `#342f28` / `#4f473d` | bordas |
| `--ink` / `--ink-2` | `#1d1b18` / `#34302b` | `#efe6d6` / `#ddd3c2` | texto, contornos |
| `--muted` | `#6f6961` | `#a3998b` | texto secundário |
| `--green` | `#cfe3b2` | `#3f4c2b` | ação primária, atual, concluído |
| `--violet` `--sand` `--mint` `--amber` `--red` `--blue` `--rose` | pastéis | versões profundas | tags, capítulos, callouts |

Paleta do palco (`PALETTE` em `engine.js`): `orange green blue yellow purple teal rose gray slab`, cada uma com `top` e `side` (2 paradas). Pacotes: laranja `#f3b47f` requisição, verde `#9fd28f` resposta, âmbar `#efb041` lento/mensagem, vermelho `#e5534b` falha/veneno.

## Componentes

- **Topbar 54 px**: logo + nome com marca-texto verde no destaque, abas (ativa = `btn-pop` verde), busca com `kbd`, botão de tema, crédito.
- **Sidebar 296 px**: pasta raiz, módulos com pasta colorida + contador `feitas/total`, lições em árvore com linhas-guia; atual = verde com contorno e sombra dura; em breve = cinza + selo. Cartão de progresso com barra.
- **Folha central**: migalha `01. Módulo / Lição 1 de 3`, título 30 px/800, tags (`min` areia, `nível` menta, `passos` violeta), resumo; **palco** (HUD de chips no topo-esquerda, ferramentas no topo-direita, legenda embaixo); **timeline** com bolinhas numeradas e trilho que se preenche.
- **Trilho direito 376 px**: cartão do passo (eyebrow `Passo n / N`, chip de capítulo colorido, título 17 px, corpo 12.5 px/1.65, callout com ícone em caixinha, "o que mudou" com marcadores `+ ~ −`, botões Voltar/Próximo, dica de teclado) e cartão "Você vai aprender".
- **Chip de capítulo**: `problem` vermelho, `technique` azul, `solution` verde, `tradeoff` âmbar, `insight` violeta, `setup` areia, `case` rosa, `recap` tinta.
- **Chips do HUD**: rótulo 9.5 px caixa-alta + valor 15 px/800, barrinha lateral colorida pelo nível.

## Layouts

`html[data-layout]` decidido antes da primeira pintura:
- `desktop` (≥ 1200 × 560): 3 colunas.
- `tablet` (≥ 960 × 600): sidebar vira gaveta (botão de menu), 2 colunas.
- `stack` (resto): uma coluna rolável, palco com 62vh, HUD rolável na horizontal, ferramentas só-ícone embaixo, timeline só com números, **barra fixa de Voltar/Próximo** no rodapé, swipe no palco troca de passo, `panel` vai para dentro do texto.

Se o HUD não cabe numa linha, as ferramentas viram só-ícone; o canvas sempre começa abaixo do HUD.

## Tema escuro

CSS: conjunto de variáveis em `:root[data-theme="dark"]`. SVG: **remapeamento automático** de cada hex minúsculo gerado pelo motor (`darkHex` em `engine.js`): neutros quentes invertem a luminosidade, pastéis viram tons profundos de baixa saturação, médios ficam, escuros clareiam. Hex **MAIÚSCULO** nunca é remapeado — use para cores que devem ficar fixas (tela do laptop, semáforo da janela).

## Trocar a marca

- `meta.brand`, `meta.logo`, `meta.credit`, `meta.tabs` cobrem o topo.
- Cores da interface: edite as variáveis no topo de `styles.css` (mantenha o contraste da tinta).
- Cores do palco: `PALETTE` e `TONES` em `engine.js` (lowercase para herdarem o tema escuro).
- Fonte: troque `--font` e os arquivos em `assets/fonts` (o motor mede texto como monoespaçado 0.6 em; com fonte proporcional, ajuste `textWidth`).
