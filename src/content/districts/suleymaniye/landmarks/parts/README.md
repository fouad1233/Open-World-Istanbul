# Parts shared by the landmarks of Süleymaniye

```mermaid
flowchart LR
  CE[cells.ts<br/>cellRow] --> SR[salis-rabi-medreseleri] & DH[suleymaniye-darulhadisi]
  CL[cloister.ts<br/>cloister, terracedCloister] --> ME[suleymaniye-medreseleri] & D[darüşşifa, imaret, tabhane]
  BE[bean-shops.ts<br/>beanShops] --> ME
```

| File | Purpose |
| --- | --- |
| `cells.ts` | row of domed students' cells with doors, windows, chimneys and a foot for slopes |
| `cloister.ts` | madrasa of the kit with a light silhouette for the horizon; the same on a vaulted basement |
| `bean-shops.ts` | shop fronts, awnings, signs, tables and `sit.N` anchors in front of a wall |

All take the `Parts` collection of the caller; use `parts.at`, not `b.at`, around them.
