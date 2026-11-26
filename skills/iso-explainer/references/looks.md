# Looks: a caixa vira o objeto que faz o papel

Um `block` (ou `db`) pode ser desenhado como um **objeto físico cujo funcionamento é o papel do componente**, no estilo da skill [anatomy](https://github.com/wheresryan22/anatomy): muitas peças pequenas e precisas, faces em quatro tons, ordem de pintura correta, uma única peça "acesa" que se move, movimento calmo ligado ao que acontece na cena. O objeto fica sobre um **plinto na cor da entidade** (a identidade de cor continua) e o nome vai numa plaqueta abaixo; `sub` vira uma linha discreta sob o nome.

## Catálogo

| `look` | objeto | o que anima | glyphs que escolhem este look |
|---|---|---|---|
| `gateway` | catraca com cancela, armário e semáforo | a cancela sobe a cada requisição; falha acende o vermelho | shield, shield-check, key-round, lock |
| `queue` | esteira sobre pés com tremonha e bandejas | a esteira anda; acelera quando chega mensagem; `items` = bandejas (0–6) | inbox, mail, list-ordered |
| `server` | rack aberto com 4 lâminas | LEDs piscam mais rápido com `cpu`; âmbar com `cpu` ≥ 85% | server, container |
| `balancer` | distribuidor giratório com 3 saídas | o ponteiro gira para a próxima saída a cada requisição | balancer, split, network |
| `worker` | prensa de bancada com engrenagens | a prensa desce a cada job; engrenagens giram ∝ `cpu` | bot, cpu, cog |
| `database` | pilha de pratos com braço e medidor de vidro | marcas giram, o braço varre na escrita; `cpu` = nível do medidor | todo `db` (padrão) |
| `cache` | arquivo de fichas com 6 gavetas | uma gaveta abre com a ficha erguida a cada acerto | hard-drive |
| `external` | maquininha de cartão sobre balcão | o cartão entra a cada chamada; luz verde (ok) ou vermelha (falha) | credit-card, landmark, message-circle, globe |
| `dlq` | caçamba com tampa aberta e cartas | uma carta cai dentro a cada mensagem; `items` = cartas no fundo | archive, trash, trash-2 |
| `scheduler` | despertador de dois sinos | ponteiros giram; o martelo toca quando um job dispara | alarm-clock, timer, calendar-clock |
| `llm` | processador na placa, com pinos e trilhas | as células do die acendem; onda a cada chamada | brain, sparkles |
| `webhook` | caixa de correio no poste | carta entra pela fenda e a bandeira sobe a cada entrega | webhook, bell, send |

`examples/catalogo-looks.course.json` mostra os 12 com tráfego (abra no navegador ou veja a galeria).

## Como escolher

- Sem `look`, a caixa escolhe pelo `glyph` (tabela acima). Glyphs ambíguos (`zap`, `check`, `clock`, `code`, `workflow`…) **continuam cubos**: use `look` explícito.
- `"look": "box"` mantém o cubo clássico. Use para **estados** (waiting / active / completed), camadas de código (Controller / Service) e qualquer coisa que não seja um componente físico — o objeto deve dizer a verdade sobre o papel.
- `db` vira `database` por padrão; `"look": "box"` volta ao cilindro.
- Tudo o mais continua igual: `color`, `s`/`d`/`w`, `cpu`, `heat`, `dead`, `dim`, `lift`, `tags`, `pills`, `inside`.

## O que muda no layout

- O nome sai do topo do cubo e vai para uma **plaqueta abaixo do plinto**. Uma pílula de `tags`/`cpu` **acima** de um vizinho pode encostar nela: rode `snapshot.mjs` e, se aparecer `overlap`, use `"pills": "below"` no vizinho ou afaste 1–2 unidades.
- Os objetos usam o footprint da caixa (`s`, ou `d`×`w`); 3,5–6 é a faixa boa. Menor que 3 perde detalhe.
- `prefers-reduced-motion`: tudo fica parado na pose de repouso.

## O movimento vem da cena

O motor avisa o look quando um pacote **chega** a ele (`ping`) e quando falha (`fail` no link). `cpu` é lido a cada quadro. Então o objeto só "trabalha" quando o passo tem `flows` passando por ele — o que reforça o roteiro: um passo sem tráfego mostra o objeto em repouso.

## Criar um look novo (estender o motor)

Em `assets/runtime/looks.js`, um look é:

```js
const meuLook = {
  build(e, P, pal) {               // P: câmera do kit alinhada ao palco; pal: paleta da cor da entidade
    const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal); // escala (catálogo desenhado para ±40), plinto
    const Z = (z) => z0 + z * u;
    const out = [base, solid(slabOf(pl(-20, -20, 40, 40, 2), z0, 30 * u, P, 6, 0.8), toneOf(pal))];
    const parte = (s, e) => beam(/* … pose a partir de s … */);
    return { env: env(hx, hy, Z(36)), layers: [...out, { live: 'parte', draw: parte }, /* frente */] };
  },
  state: () => ({ t: 0 }),
  ping(s, kind, failed) { /* um pacote chegou */ },
  tick(s, dt, e) { s.t += dt; return { parte: true }; }, // devolve quais partes redesenhar (ou null)
};
```

Regras: pinte de trás (−x, −y, baixo) para frente (+x, +y, alto); faces visíveis são +x (frente-direita) e +y (frente-esquerda). Hex minúsculo segue o tema escuro; **MAIÚSCULO fica fixo** (borracha, chip, aberturas, telas). Uma peça acesa só. Registre em `LOOKS` e, se fizer sentido, em `GLYPH_LOOK`. O teste `test/looks.test.mjs` cobre todo look automaticamente (geometria finita, ≥ 30 caminhos, movimento). Receitas de peças: `references/figure-craft.md`.
