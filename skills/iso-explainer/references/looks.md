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

**Dentro de um serviço** (camadas de código) e infraestrutura em volta:

| `look` | objeto | o que anima | glyphs que escolhem este look |
|---|---|---|---|
| `controller` | balcão de atendimento com janela e carimbo | o carimbo desce a cada requisição; luz vermelha na falha | code, code-xml, braces, route, square-code, door-open |
| `service` | bancada com caixa de engrenagens e morsa | engrenagens giram ∝ `cpu`; aceleram a cada chamada | workflow, puzzle, component, blocks, wrench, hammer, git-branch |
| `repository` | arquivo de gavetas com livro-razão | uma gaveta sai com as fichas a cada consulta | folder, folder-open, files, file-text, book-open, library, table |
| `validator` | gabarito com trilho, bandeja de rejeitos e duas luzes | a ficha passa pelo gabarito (verde) ou é empurrada para os rejeitos (vermelho) | list-checks, check-check, file-check, scale, scan-line |
| `middleware` | filtro em linha num duto, com manômetro | o ponteiro dá um salto a cada requisição; vermelho na falha | funnel, layers, git-merge |
| `adapter` | tomada e plugue com cabo | o plugue entra quando há tráfego; falha o solta com luz vermelha | plug, plug-2, plug-zap, cable, link, arrow-left-right, unplug |
| `storage` | caixotes empilhados num palete | um caixote desce na pilha a cada upload; `items` = caixotes | package, boxes, cloud, cloud-upload, folder-archive, warehouse, image |
| `search` | fichário giratório sob uma lupa | o fichário gira e a lupa vai até a ficha achada | search, scan-search, text-search, file-search |
| `auth` | quadro de chaves e leitor de crachá | o crachá encosta no leitor; verde aceito, vermelho recusado | fingerprint, user-check, id-card, badge-check, key, user-round-check |
| `monitor` | tela com gráfico ao vivo e giroflex | o gráfico anda ∝ `cpu`; giroflex vermelho na falha | activity, gauge, chart-line, chart-column, monitor, eye, radar |
| `stream` | central de difusão com saídas e mastro | cada evento sai por todas as saídas; anéis pulsam no mastro | radio, rss, megaphone, share-2, satellite-dish |
| `config` | painel de chaves e controles deslizantes | uma chave vira a cada mudança; luzes indicam ligado/desligado | settings, settings-2, sliders-horizontal, sliders-vertical, toggle-left, toggle-right, flag |

`examples/catalogo-looks.course.json` mostra os 24 com tráfego, e um look escrito para o curso (abra no navegador ou veja a galeria).

## Como escolher

- Sem `look`, a caixa escolhe pelo `glyph` (tabelas acima). Glyphs ambíguos (`zap`, `check`, `clock`…) **continuam cubos**: use `look` explícito.
- **Toda peça com papel ganha objeto**, inclusive dentro de um `inside`: camadas de código (controller, service, repository…) usam os looks da segunda tabela. `"look": "box"` fica só para **estados** (waiting / active / completed) e conceitos abstratos que não são uma peça do sistema.
- Nenhum dos 24 diz a verdade sobre a peça (um emissor de nota fiscal, um robô de separação, um leitor de RFID)? **Escreva um look para o curso** (abaixo) em vez de cair no cubo.
- `db` vira `database` por padrão; `"look": "box"` volta ao cilindro.
- Tudo o mais continua igual: `color`, `s`/`d`/`w`, `cpu`, `heat`, `dead`, `dim`, `lift`, `tags`, `pills`, `inside`.

## O que muda no layout

- O nome sai do topo do cubo e vai para uma **plaqueta abaixo do plinto**. Uma pílula de `tags`/`cpu` **acima** de um vizinho pode encostar nela: rode `snapshot.mjs` e, se aparecer `overlap`, use `"pills": "below"` no vizinho ou afaste 1–2 unidades.
- Os objetos usam o footprint da caixa (`s`, ou `d`×`w`); 3,5–6 é a faixa boa. Menor que 3 perde detalhe.
- `prefers-reduced-motion`: tudo fica parado na pose de repouso.

## O movimento vem da cena

O motor avisa o look quando um pacote **chega** a ele (`ping`) e quando falha (`fail` no link). `cpu` é lido a cada quadro. Então o objeto só "trabalha" quando o passo tem `flows` passando por ele — o que reforça o roteiro: um passo sem tráfego mostra o objeto em repouso.

## Criar um look para o curso (o agente escreve)

Quando o domínio pede um objeto que não está no catálogo, escreva um arquivo `.mjs` ao lado do curso e declare-o:

```json
{ "looks": ["./looks/impressora.mjs"], "lessons": [ … { "type": "block", "look": "impressora", "label": ["Emissor NF"] } … ] }
```

O arquivo **não tem imports**: o kit de desenho chega como argumento. Ele devolve os looks (e, opcional, glyphs que passam a escolhê-los):

```js
export default ({ kit, core }) => {
  const { slabOf, cylinder, segment, lineOnTop, pointsAt } = kit;          // geometria (anatomy kit)
  const { NEUTRAL, toneOf, solidTone, solid, line, dots, beam, env, rig, planeX, planeY, gear } = core; // pintores
  const impressora = {
    build(e, P, pal) {               // P: câmera alinhada ao palco; pal: paleta da cor da entidade
      const { u, z0, at, pl, base, hx, hy } = rig(e, P, pal); // escala (desenhe para ±40), plinto na cor da entidade
      const Z = (z) => z0 + z * u;
      const corpo = solid(slabOf(pl(-26, -22, 44, 44, 4), z0, 20 * u, P, 6, 0.8), toneOf(pal));
      const papel = (s) => solid(slabOf(pl(7, -13, 1.2, 26, 0.2), Z(20), (2 + s.out * 26) * u, P, 2), solidTone('#fbf7f0'));
      return { env: env(hx, hy, Z(48)), layers: [base, corpo, { live: 'papel', draw: papel }] };
    },
    state: () => ({ out: 0, t: 0 }),
    ping(s, kind, failed) { s.t = 1.2; },                   // um pacote chegou (failed = falhou no link)
    tick(s, dt, e) { s.t = Math.max(0, s.t - dt); const o = s.out; s.out = s.t > 0 ? Math.min(1, o + dt) : 0; return o !== s.out ? { papel: true } : null; },
  };
  return { looks: { impressora }, glyphs: { printer: 'impressora' } };
};
```

Exemplo completo: `examples/looks/impressora.mjs` (usado no catálogo). Os 24 looks em `assets/runtime/looks.js` e `looks-more.js` são a melhor referência de peças e movimento; receitas em `references/figure-craft.md`.

**O `validate` carrega e desenha cada look** (três tamanhos, pings e quadros) e recusa com caminho JSON: imports, nome repetido ou fora de `a-z0-9-`, `build` que lança erro, `env` inválido, geometria com `NaN`, e SVG com script, `on…=` ou documento embutido. O `build` embute o arquivo no HTML (continua um arquivo único, offline). O arquivo é **código executado** no `validate`/`build` (Node) e na página: escreva-o você mesmo ou use só looks de fontes confiáveis, como faria com qualquer script do projeto. Depois, `snapshot` como sempre: o look precisa ser legível no tamanho real.

Regras de desenho (as mesmas do catálogo): pinte de trás (−x, −y, baixo) para frente (+x, +y, alto); faces visíveis são +x (frente-direita) e +y (frente-esquerda). Hex minúsculo segue o tema escuro; **MAIÚSCULO fica fixo** (borracha, chip, aberturas, telas). Muitas peças pequenas, uma peça acesa só, movimento calmo ligado a `ping`/`cpu`. `tick` devolve só as partes que mudaram (ou `null`) — redesenhar tudo a cada quadro pesa no celular.

## Contribuir um look para o catálogo

Um look útil para muitos cursos vai para `assets/runtime/looks-more.js` (mesmo formato, com imports normais do kit), em `MORE_LOOKS` e, se fizer sentido, em `MORE_GLYPHS`. O teste `test/looks.test.mjs` cobre todo look automaticamente (geometria finita, ≥ 30 caminhos, movimento).
