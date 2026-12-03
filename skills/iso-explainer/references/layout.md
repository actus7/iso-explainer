# Layout: coordinates, recipes and routing

## Automatic layout (default)

An entity without `x`/`y` (in `defs`, in `insides.*.defs` or inline in a step) is positioned at build time by `scripts/lib/layout.mjs`:

- **Columns by flow.** The column is the distance from the flow's origin, following the `links` (the entities nobody calls). Round-trip cycles do not stretch the scene: the way back becomes a return link.
- **Leaves beside.** A database, cache or key that only talks to one central component (3 or more neighbors) sits in that component's column, just below. Up to 2 per component; with more, they become a column (fan-out). Two exceptions keep the main path in one row: a feeder that is the only way into its component (the client in front of the edge) opens the first column, and when every way out of a component ends in a leaf, the first of them in `links` order (worker → partner, before worker → DLQ) takes the next column.
- **Order** within the column: what carries the flow on to a later column takes the main row, dead ends hang below; then barycenter of the predecessors, to untangle links.
- **Lanes.** Long flows break into lanes of up to 6 columns, in a serpentine; the number of columns is what gives the biggest zoom on a 16:10 stage.
- **Spacing** by the largest object: about 210 px between columns and 133 px between rows (object + plaque). Columns open up for the longest label on a link between them, and a leaf whose link has a label gets half a row more. Links without a route become `via: "straight"`.

In other words: declare **what exists and who talks to whom**; for the layout, the order and direction of the `links` matter. Entities with `x`/`y` (and `zone`, `crowd`, `queue`, `panel`) keep the position you wrote, so you can pin just one piece. Mixing the two needs care: the layout does not dodge pinned pieces, and `validate` warns when they collide.

## Coordinate system

2:1 dimetric projection. One grid unit = a 28 × 14 px diamond.

```
screen X = 14·(x + y)        screen Y = 7·(x − y) − z
```

```
              +y  ↗
                /
   (screen) ←── ● ──→
                \
              +x  ↘
```

- **+x goes down-right (↘)**, **+y goes up-right (↗)**.
- Points with `x = y` sit on the center horizontal line; increasing `x` and `y` together moves to the right.
- Depth: whatever has the larger `x − y` is **in front** (lower on screen).
- Screen-aligned alternative: `at: [col, row]` → `x = col + row`, `y = col − row`. `col` = 28 px to the right, `row` = 14 px down. Use `at` when you think "to the right / below"; use `x,y` when you want lines along the isometric axes (the characteristic look). The examples use `x,y`.

Sizes on screen: a `block` `s:4` takes ~112 px of width and ~102 px of height (diamond 56 + `h` 46). A `db` `r:1.7` ~ 68 px wide. A 9×9 `crowd` ~ 252 px. A 6×6 `device` ~ 170 px.

## Spacing

- Center to center along an axis: **9 units** between `s:4` blocks (5 of clearance), **7–8** for `s:3.2–3.6` blocks in a row.
- Meter/pills rise ~26 px per item above the block: in a ↗ row (y axis) the meters of the block behind touch the one in front at spacing < 7. Use 8, or `pills: "below"`, or drop the `cpu` when it is not the subject.
- Link labels need ~60–90 px of free stretch: links with fewer than 6 visible units almost always push the label onto something.
- The validator warns when footprints touch (< 1.5 units of clearance).

## Recipes (tested coordinates)

**1. Linear pipeline ↘ (along x)**: natural reading from top-left to bottom-right.
```
phone (-12,0) → prov (-3,0) → hook (6,0)        automatic links (aligned → straight)
```

**2. Turn ↗ (continues along y)**: forms the "V" that gives the composition rhythm.
```
hook (6,0) → broker (6,9) → workers (·,18) → ai (6,27)
```

**3. Fan-out with a bus (1 → N, row along y)**
```json
"lb":   { "x": -4, "y": 6 },
"apiA": { "x": 6, "y": -2 }, "apiB": { "x": 6, "y": 6 }, "apiC": { "x": 6, "y": 14 },
"a": { "from": "lb", "to": "apiA", "pts": ["lb", [1, 6], [1, -2], "apiA"] },
"b": { "from": "lb", "to": "apiB" },
"c": { "from": "lb", "to": "apiC", "pts": ["lb", [1, 6], [1, 14], "apiC"] }
```
The middle branch is straight; the side ones run to the junction (x=1), go down/up along the y axis and enter from the side.

**4. Fan-out with a bus (row along x)**
```json
"broker": { "x": 6, "y": 9 },
"w1": { "x": -1, "y": 18 }, "w2": { "x": 6, "y": 18 }, "w3": { "x": 13, "y": 18 },
"c1": { "from": "broker", "to": "w1", "pts": ["broker", [6, 13.5], [-1, 13.5], "w1"] },
"c3": { "from": "broker", "to": "w3", "pts": ["broker", [6, 13.5], [13, 13.5], "w3"] }
```
Fan-in (N → 1) is the mirror: `["w1", [-1, 22.5], [6, 22.5], "ai"]`.

**5. Zone around a row** (layer, cluster, VPC)
```json
"tier": { "type": "zone", "x0": 3, "x1": 9, "y0": -6.5, "y1": 17.5, "label": "API layer" }
```
Margin of ~3 units around the footprints; leave **~4 free units at the `y0` edge**, where the label runs. A link `from: "tier"` leaves from the zone edge: one link stands for "all the instances".

**6. Parallel exits from a zone** (cache / database / replica)
```json
"cache":   { "x": 17, "y": -5 },  "k":  { "from": "tier", "to": "cache",   "via": "y" },
"db":      { "x": 17, "y": 6 },   "tq": { "from": "tier", "to": "db" },
"replica": { "x": 17, "y": 16 },  "r":  { "from": "tier", "to": "replica", "via": "y" },
"rep": { "from": "db", "to": "replica", "style": "dashed" }
```
With `via: "y"` the corner is inside the zone, so the three lines leave in parallel through the edge.

**7. Crowd → entry**
```json
"users": { "type": "crowd", "x0": -19, "x1": -10, "y0": 1.5, "y1": 10.5, "count": 5 },
"lb":    { "x": -4, "y": 6 }       // same y as the crowd's center → straight link
```

**8. Side dependency** (side-car, idempotency key, DLQ): place it 7–10 units away, off the main axis, with a straight or L link. E.g. `dlq (16,9)` beside `broker (6,9)`; `keys (21,14)` with an L link from `w3 (13,18)`.

## Link routing

Without `pts`, the link is routed by itself in an L **along the isometric axes**:
- `via: "x"` (default): walks in x up to `to.x`, then in y → corner `(to.x, from.y)`.
- `via: "y"`: walks in y first → corner `(from.x, to.y)`.
- Origin and destination aligned on an axis → straight. `via: "straight"` forces a direct diagonal (use sparingly; it breaks the isometric look).

Careful: the automatic corner can land **on top of another entity** (e.g. from `lb` to `apiA` with `apiB` in the corner). In that case use `via: "y"` or `pts` with a junction.

Waypoints in `pts` (all resolved to the entities' centers):
- `"id"`: entity center
- `"id+2"` / `"id-1.5"`: center shifted on both axes
- `["idA", "idB"]`: x of A, y of B (corners aligned to entities)
- `["id+3", 4]`, `[1, 6]`: mixes and numbers

The stroke is clipped at the outline of the origin and destination (arrows touch the edge), and the corners are rounded.

## Link labels

Positioned automatically: the engine tests ~40 positions along the link (both sides, near and far) and picks the one that collides least with bodies, pills, other labels and lines. `labelAt` (0–1) changes the preferred point. If the snapshot reports overlap: shorten the text, lengthen the link, move the neighboring entity away, or move `labelAt`.

## Camera

- Each step is framed automatically (max zoom 1.6, min 0.3, 16 px margin).
- The whole lesson's shots are precomputed in sequence: if the new content still fits the previous framing, **the camera does not move** (no jitter between steps).
- With a `panel`, the engine looks for the free corner and moves away/shrinks the diagram until the card covers nothing.
- Very wide compositions end up small: aim for a ~16:9 to 2:1 proportion for the final scene. Long pipelines work better folded into a "V" (recipes 1+2) than in a single diagonal.
- The reader can zoom (Ctrl/⌘+wheel, double click, pinch), drag and return with `0`.

## Layout checklist

1. Draw the **final** scene first; earlier steps only remove/change state.
2. Main axis ↘ or ↗; branches perpendicular.
3. No automatic corner passing through another entity.
4. Room above blocks with a meter/tags.
5. Run `validate` (geometry) and `snapshot` (labels, HUD, clipping).
