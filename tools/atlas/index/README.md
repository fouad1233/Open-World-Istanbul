# atlas/index — files to tables

```mermaid
flowchart LR
  U["units(): key + files"] --> D{changed?} --> E["extract(units): facts as JSON"] --> W["write(db)"] --> T[(tables + thing)]
```

| File | Reads | Note |
| --- | --- | --- |
| `world.mjs` | tiles, `roads.owc`, `rails.owc`, `far.owc`, `ferries.json` | uses the decoders of `@kit/world`; one tile = one unit; edges of one name within 80 m of each other form one street |
| `content.mjs` | `pieces.json`, `src/content/*/*`, `src/kit/props` | JSON where there is JSON, otherwise the pack is imported in Node and its default export is asked; a pack that fails keeps its last good facts; the `goods` of a shop count as items |
| `code.mjs` | `src/**/*.ts`, `manifest.json` | one file = one unit |
| `scan.mjs` | TypeScript text | declarations, members, documentation, calls; no compiler |
| `things.mjs` | | the name index |

New kind of content: a folder `src/content/<kind>/<id>/` appears by itself; add its note and links to `NOTE` and `links` in `content.mjs`.
