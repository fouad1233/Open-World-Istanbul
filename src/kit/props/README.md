# kit/props — the prop library

Small things by id, used by districts, shops, interiors and hands. A prop is a pure function on the modelling language.

```mermaid
flowchart LR
  T[types.ts<br/>PropDef] --> S[street] & M[market] & F[furniture] & H[hand]
  S & M & F & H --> I["index.ts<br/>PROPS, prop(id), drawProp(b, id, at)"]
  I --> D[district.json: props] & R[interiors, shops] & C["characters.hold()"]
```

| Group | Content |
| --- | --- |
| [`street`](street/README.md) | lamps, benches, bins, traffic lights, signs, stops, kiosks |
| [`market`](market/README.md) | carts, stalls, tables, awnings, food |
| [`furniture`](furniture/README.md) | homes, shops, offices |
| [`hand`](hand/README.md) | things people hold |

Add a prop: write a `PropDef` in a file of its group and list it in the group's `index.ts`. Ids are lower case with dashes and never change.
