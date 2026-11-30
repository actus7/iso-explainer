# Ofício das figuras (looks e visões internas)

Condensado das regras e receitas da skill [anatomy](https://github.com/wheresryan22/anatomy) (MIT, © 2026 Ryan), cujo kit (`assets/runtime/kit.js`) está embutido aqui. Vale para escrever um look novo ou uma figura de `inside`.

## A ideia que importa

**O objeto é a explicação.** Não desenhe caixas, setas e rótulos: invente uma máquina real, bem-feita, cujo funcionamento *é* o conceito, e diga numa frase o que se move e o que esse movimento significa. Dois jeitos de errar: **abstrato demais** (placas flutuando, caixas com nome) e **chapado demais** (um bloco grande com duas linhas). O remédio é o mesmo: uma máquina reconhecível feita de muitas peças pequenas e com propósito.

| Conceito | Objeto |
|---|---|
| rate limit (token bucket) | tubo de fichas com dispensador e catraca |
| fila | esteira com bandejas |
| cache que pula trabalho | arquivo de fichas: a gaveta certa abre |
| circuit breaker | disjuntor com alavanca que desarma e rearma |
| consistent hashing | carrossel com escaninhos em volta de um anel |
| LSM tree | prateleiras que descem e se compactam em caixas maiores |
| backoff exponencial | relógio com marcas que se espaçam |

## Fluxo

1. **Verdade primeiro.** Números e comportamento reais (taxas, capacidades, limiares). A leitura ao vivo, o movimento e a legenda saem do mesmo modelo puro.
2. **Invente o objeto** (uma frase: o que se move e o que significa).
3. **Lista de peças antes da geometria:** base (placa, pés, ranhura, parafusos nos cantos, régua, plaqueta), estrutura (colunas, trilhos, batentes), mecanismo (carro, buchas, molas, ponteiro), controles (botão serrilhado, alavanca) e o sujeito — a única peça acesa. 40–80 numa figura; 15–35 num look.
4. **Mundo:** unidades ≈ 1 px do objeto real, x e y no chão, z para cima. Planos como retângulos arredondados `{x, y, w, d, r}`. Figura: `fitProjection(pontos, 640, 360, { pad })`. Look: `rig()` já dá a câmera do palco.
5. **Geometria uma vez:** tudo que é estático é calculado no build; partes móveis são redesenhadas só quando mudam.
6. **Pinte de trás para frente, de baixo para cima.** Divida o que abraça outra peça (mola em volta de uma haste = metade de trás, haste, metade da frente). Peça móvel é desenhada no lugar onde fisicamente está.
7. **Moldura** (figuras): Fig n, título curto, dica de interação, leitura ao vivo; palavras fora do desenho.
8. **Movimento calmo:** seguimento exponencial ou mola de verdade, nunca salto; pausa fora da tela; pose parada com reduced motion.
9. **Verifique como um crítico:** capture, amplie 3–4× e procure faces vazias, linhas soltas, ordem de pintura errada; nos dois temas.

## Regras de acabamento

- **Sólidos, não arames.** Toda peça tem preenchimento; o que está na frente esconde o que está atrás. Sem linhas tracejadas de "escondido".
- **Deixe o kit sombrear:** `slabOf`/`cylinder`/`extrude` dão quatro tons de lado e um topo mais claro; `beam` faz peças inclinadas ou giradas.
- **Hierarquia de tons:** base e pés discretos, estrutura neutra, sujeito com cor; **uma** peça acesa (a que o leitor deve olhar). Cor só onde a cor é o assunto.
- **Detalhe pequeno e preciso, nunca ruído:** chanfros 0,4–1,6; ranhura a 4–6 da borda; parafusos como ponto + anel nos cantos; régua com marca a cada 4–5 e maior a cada 5ª; plaqueta com três linhas de "texto". Cada detalhe pertence a uma peça.
- **Toda linha termina em algo** (uma face, outra linha, um ponto). Sem linhas de chamada, balões ou setas de cota.
- **Volume:** espessura real, coisas apoiadas em coisas, sombra suave sob a base e sob o que está erguido.
- **Composição:** o objeto ocupa 55–65% do cartão e ainda se lê a 390 px de largura.
- **Tema:** hex minúsculo segue o tema escuro; MAIÚSCULO fica fixo para materiais escuros por natureza (borracha, chips, aberturas, telas).

## Receitas (kit + pintores)

```js
import { kit as K, paint as C } from '../../assets/figure/figure.mjs'; // aliases usados abaixo (como em examples/figures/token-bucket.build.mjs)
// base com pés, ranhura e parafusos
for (const [x, y] of K.corners(BASE, 14)) art.push(C.solid(K.cylinder(x, y, 6, -5, 5, P, 18), DARK));
art.push(C.solid(K.slabOf(BASE, 0, 10, P, 8, 1.6), C.NEUTRAL) + C.line(K.planOutline(K.insetPlan(BASE, 6), 10, P), 'lo'));
for (const [x, y] of K.corners(BASE, 9)) art.push(C.screw(P, x, y, 10));
// régua: tira fina + marcas penduradas na borda
const t = K.topTicks(-100, 40, 4, 5, edgeY, z, [2.5, 4.5], P); C.line(t.minor, 'lo') + C.line(t.major, 'mid');
// vidro (tubo, medidor): conteúdo primeiro, depois o vidro
art.push(conteudo, C.glass(K.cylinder(x, y, r, z, h, P, 36)));
// botão serrilhado
C.solid(K.cylinder(x, y, r, z, h, P, 24), C.NEUTRAL, { inner: C.line(K.knurl(x, y, r, z, z + h, 28, P), 'lo') });
// braço/alavanca girando: beam de a até b, `side` = eixo da largura
C.beam(pivo, ponta, [0, 0, 1], largura, espessura, P, C.solidTone('#e5534b'));
// desenho num plano vertical (mostrador, porta, engrenagem): planeX/planeY com pares [a, z]
C.fillPath(C.planeY(yFace, C.gear(cx, cz, r, 10, rot), P), '#ebe3d7');
```

Exemplo completo: `examples/figures/token-bucket.build.mjs` (figura) e os 12 looks em `assets/runtime/looks.js`.
