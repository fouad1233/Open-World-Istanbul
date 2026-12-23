# furniture

Pieces that a room asks for by name (`InteriorDef.furniture`). Pure drawing with colliders, no behaviour.

```mermaid
flowchart LR
  D["{ kind: 'sofa', at, yaw, w, color }"] --> I[index.ts<br/>name -> function] --> S[seats, living, kitchen, small, modern, garage] --> B[ModelBuilder]
```

The kind is the name of the function in kebab-case: `coffeeTable` -> `coffee-table`. A new exported function is a new piece.

| File | Kinds |
| --- | --- |
| `seats.ts` | sofa, armchair, chair, stool, divan, bed |
| `living.ts` | table, coffee-table, tea-tray, bookshelf, vitrine, drawers, rug, picture, mirror, radiator, stove |
| `kitchen.ts` | counter, wall-cupboard, worktop-things, fruit-bowl, breakfast, washing-machine, boiler |
| `small.ts` | shoe-rack, coat-hooks, plant, sill-pots, clock, book-pile, desk, towel-rail, bath-mat, copper-pot |
| `modern.ts` | low-sofa, marble-table, island, fitted-wall, canvas, telescope, suitcase |
| `garage.ts` | workbench, tool-wall, tyres, rack, bay, gate, tube-light |

Things at a wall have their back at z = 0, others are centred. Look at them: `npm run -s shot -- model src/modules/gameplay/interiors/dev/furniture.ts --export seats --views front-right`.
