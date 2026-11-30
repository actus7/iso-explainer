# Modo história: como o sistema chegou até aqui

O mesmo palco, contando a **evolução** do projeto: cada passo é um momento datado (um marco, um incidente, uma decisão, uma consequência) e a arquitetura no palco é a daquele momento. O público sai sabendo não só *como* funciona, mas **por que é assim**.

Ative com `"meta": { "mode": "story" }`. Exemplo: `examples/historia-pedidos.story.json`.

## Fluxo de trabalho

1. **Colete o material**: `node SKILL_DIR/scripts/harvest.mjs <repo> --out .iso-explainer/<id>/dossier` (opções abaixo). Leia `dossier.md` inteiro.
2. **Leia o que o dossiê aponta**: abra os ADRs/RFCs citados, os commits de infra (`git show <hash> --stat`), o código atual. O dossiê é índice e evidência, não verdade.
3. **Monte a linha do tempo** em eras (capítulos = `lessons`): MVP, primeira crise, escala, confiabilidade, migração X… 3–6 passos por capítulo.
4. **Para cada virada**, escreva o passo: o que doía (`incident`/`motivation`), o que se decidiu (`decision` com o registro), o que mudou (`consequence`). A cena muda junto: entra a peça nova, sai a antiga, `ghost` para o que foi cogitado e descartado.
5. **Cite as fontes** em cada passo. Sem fonte → diga no texto que é reconstrução ("pelo histórico de commits, provavelmente…").
6. **Feche** com um passo `learning`/`milestone` "Hoje" e um `panel` com a linha do tempo resumida.
7. Valide (o validador avisa quando faltam `date` e `sources` em passos de decisão/incidente), compile, confira com snapshot.

## O coletor (`scripts/harvest.mjs`)

```bash
node scripts/harvest.mjs ../meu-projeto --out .iso-explainer/historia/dossier                     # tudo, sessões auto-detectadas
node scripts/harvest.mjs ../meu-projeto --since 2025-01-01 --until 2025-12-31
node scripts/harvest.mjs ../meu-projeto --sessions none                          # só docs + git
node scripts/harvest.mjs ../meu-projeto --sessions ~/exports/chats,~/notas       # pastas extras (.jsonl/.json/.md)
```

| Fonte | O que extrai |
|---|---|
| ADRs, RFCs, design docs, postmortems (`docs/adr`, `decisions/`, `rfcs/`, `ADR-001.md`, `0003-*.md`…), ARCHITECTURE, CHANGELOG, CLAUDE.md, AGENTS.md, README | título, status, data (do arquivo ou do 1º commit dele), seções Contexto / Decisão / Alternativas / Consequências (MADR, Nygard ou livre) |
| git | tags, merges (PRs), commits que mexem em infra/deps/migrations (docker-compose, Dockerfile, Terraform, k8s/Helm, CI, package.json, migrations…), commits com sinal de decisão, commits por mês (lê os 4000 commits mais recentes) |
| Sessões do **Claude Code** (`~/.claude/projects/<pasta-do-projeto>`) | data, pedido inicial, resumos, trechos com sinal de decisão/motivação, arquivos editados |
| Sessões do **Codex CLI** (`~/.codex/sessions`, filtradas pelo `cwd` do projeto) | idem |
| Qualquer pasta (`--sessions dir`) | `.jsonl`/`.json` de chats exportados (Cursor, Gemini, ChatGPT…) e notas `.md` |

Saída: `dossier.md` (para ler; cortado em `--max-chars`, padrão 60 000) e `dossier.json` (tudo, estruturado). **Segredos são mascarados** (chaves de API, tokens, JWT, senhas em URLs e em `password=`). Mesmo assim, revise antes de publicar: nomes de clientes, dados pessoais e detalhes de incidentes podem precisar sair.

## Campos do passo no modo história

```jsonc
{
  "short": "ADR-003",
  "date": "4 mar 2025",              // aparece no painel e embaixo do rótulo na timeline
  "chapter": "decision",             // motivation | context | incident | decision | alternative | consequence | migration | milestone | learning
  "title": "Tirar a cobrança da requisição",
  "body": ["O que levou à decisão, em 1–2 parágrafos."],
  "decision": {                      // registro de decisão (cartão próprio no painel)
    "id": "ADR-003", "status": "accepted", "date": "2025-03-04",   // accepted | proposed | superseded | rejected | deprecated
    "context": "O que doía.",
    "decision": "O que foi decidido.",
    "alternatives": [{ "name": "Aumentar o timeout", "why": "o cliente continuaria esperando 8 s" }],
    "consequences": ["+ checkout em ~200 ms", "- confirmação assíncrona", "~ depende do PSP"]
  },
  "sources": [                       // chips no fim do passo; url opcional
    { "kind": "adr", "label": "ADR-003 · Cobrança assíncrona", "url": "https://…" },
    { "kind": "session", "label": "Sessão Claude Code", "note": "3 mar 2025" },
    { "kind": "commit", "label": "67966c7 · adiciona redis e worker" }
  ],
  "scene": { … }                     // a arquitetura NAQUELE momento
}
```
`sources.kind`: `adr rfc session commit pr issue incident postmortem doc chat meeting metric link`. Na lição, `badge: { "text": "jan – mar 2025", "icon": "calendar" }` marca o período do capítulo.

Vocabulário da interface: Projeto · N capítulos · Capítulo 1 de 3 · Linha do tempo · Decisões desta fase · Na arquitetura · Fontes. Sem progresso de curso.

## Como contar bem

- **Motivação antes da decisão.** O passo de incidente/motivação mostra a dor no palco (`heat`, `fail`, pacotes `slow`, métricas ruins); só o passo seguinte traz a peça nova.
- **As alternativas são metade da história.** Use `alternatives` com o porquê de cada descarte; se uma alternativa foi realmente tentada, mostre-a num passo `alternative` (com `ghost` ou a peça que depois sai).
- **Consequências honestas**: o custo de cada decisão abre o próximo capítulo (`callout` do tipo `next`).
- **Arquitetura de época**: não mostre peças antes de existirem; ao migrar, a peça antiga sai (ou vira `dim`/`ghost`) no passo da migração.
- **Datas aproximadas são ok** ("mar 2025"), inventadas não. Se o mês é inferido do git, diga.
- **Pessoas**: prefira "o time decidiu"; cite nomes só se a fonte for pública no time e a pessoa concordar.
- **Fidelidade**: cada afirmação deve vir de uma fonte do dossiê ou do código. Sessões de agente registram ideias discutidas, não necessariamente o que foi feito — confirme no git/código.
