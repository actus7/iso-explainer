# Traffic: flows, packets and link styles

Flows start **after** the step transition ends, and each step replaces (or inherits) the whole list.

## Flow fields

| Field | Default | Effect |
|---|---|---|
| `route` | — | list of link ids traveled in sequence. An item can be a list (`["a","b","c"]`) = alternatives chosen round-robin (or by `weights`) |
| `routes` | — | alternative complete routes: `[{ "path": [...], "kind"?, "weight"? }]` |
| `pick` | round-robin | `"weights"` draws by `weight` (in `routes`) or by `weights: [..]` (alternatives in `route`) |
| `fanout` | false | with `routes`: fires one packet on **every** route at once (pub/sub, replication) |
| `kind` | `req` | packet look (table below) |
| `pattern` | — | list of kinds alternated per packet (`["msg","msg","poison"]`) |
| `rate` | 1 | packets per second |
| `speed` | 1 | speed multiplier (base 155 px/s; `heavy` ×0.7, `ping` ×0.85, `slow` ×0.32) |
| `bounce` | false | on reaching the end, goes back along the same path as a **response** (turns green) |
| `hold` | 0 | seconds parked at the destination before returning (pulsing): slow processing, I/O wait |

Between segments the packet vanishes for 0.16 s and reappears at the start of the next link (it can "jump" from one entity to another, useful for zone → entity).

Failures: `"fail": 0.3` **on the link** makes 30% of packets explode (red X) on reaching the end of that link. Packets that complete the route make a green ring.

## Packet types (`kind`) and legend

| kind | Visual | Use for |
|---|---|---|
| `req` | orange dot (returns green) | ordinary request |
| `res` / `push` | green dot | response, server push |
| `slow` | amber dot, slow | slow request, queue, imminent timeout |
| `heavy` | large orange square | upload, heavy query, batch |
| `mine` | lilac dot | "the reader's/Alice's request" followed among the others |
| `write` | small dark square | write, replication, log |
| `msg` | amber square | message/event in a queue |
| `poison` | red square | poison message, attack, leaked data |
| `empty` | light dot | empty response, encrypted/unreadable payload |
| `ping` | small green ring | health check, heartbeat |
| `kill` | red ring | invalidation, cancellation |
| `retry` | amber dot | new attempt |
| `event` | blue dot | domain event |

In the lesson, `legend` should list only the types that appear, plus `fail` if there are failures.

## Link styles

| style | Visual | Use for |
|---|---|---|
| `solid` (default) | continuous stroke, draws itself on appearing | active connection |
| `dashed` | dashed | asynchronous, replication, optional |
| `off` | gray dashed, faded arrow | disabled, out of rotation, "remembered" cache |
| `beat` | green dotted | continuous heartbeat / health check |
| `cut` | red dashed | broken connection, network partition |
| `hot` | thick orange | critical path / bottleneck |

Changing the `style` between steps (patch `{ "style": "off" }`) animates the color change.

## Useful patterns

- **Request/response**: `{ "route": ["u","q"], "bounce": true, "rate": 1.4 }`
- **Saturation**: raise `rate`, `kind: "slow"`, `fail` on the incoming link, `heat` + `cpu: 0.97` on the server.
- **Load balancing**: `{ "route": ["in", ["a","b","c"], "db"], "bounce": true, "rate": 4 }`
- **Server out of rotation**: remove it from the alternatives and mark the link `style: "off"`.
- **Cache-aside with 85% hit rate**: `routes` with weights 6/6/6 for the cache and 3 for the database, `pick: "weights"`.
- **Queue piling up**: producer with high `rate` + `queue` with growing `n` between steps; consumers with `hold`.
- **Pub/sub**: `{ "routes": [{ "path": ["t1"] }, { "path": ["t2"] }, { "path": ["t3"] }], "fanout": true, "kind": "event" }`
- **Poison message going to the DLQ**: `pattern` on the producer + a separate flow `{ "route": ["d"], "kind": "poison", "rate": 0.35 }`.
- **Write + replication**: two flows, `write` to the primary and `write` on the dashed replication link.
