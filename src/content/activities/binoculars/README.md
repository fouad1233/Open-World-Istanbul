# binoculars

Looks from viewpoints at the real skyline; what is in the middle says its name. Also with the binoculars from the backpack.

```mermaid
flowchart LR
  S[sights.ts<br/>22 landmarks] --> I[index.ts<br/>view, zoom, names]
  W[(world: toLocal)] --> I
```

| File | Job |
| --- | --- |
| `sights.ts` | place, height and one line about each |

A new sight: one line in `sights.ts`; `y` = metres above the sea of its most visible part.
