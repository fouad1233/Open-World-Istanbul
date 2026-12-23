# Shapes

A body is a table of cross-sections. `beast-measures.ts` and `bird-measures.ts` hold nothing but measured numbers; the builders turn them into nets.

```mermaid
flowchart LR
  T[beast-measures.ts<br/>bird-measures.ts] --> B[beast.ts · bird.ts<br/>trunk, legs, ears, wings]
  C[curve.ts<br/>smooth sections, skin weights] --> B
  B --> W[weave.ts<br/>nets → mesh, normals, picture areas]
  W --> M[(AnimalMesh + patches)]
```

- Every species of a family calls the same nets with the same row counts, so vertex 700 is the same place on a cat and on a horse.
- `Patch` remembers which area of the coat picture a net uses; the painter walks over it.
- Row numbers of the trunk are a contract: 2 hip, 7 shoulder, 9 neck, 14 eyes, 17 nose (birds: 4 belly, 7 neck, 11 crown, 13 bill).
