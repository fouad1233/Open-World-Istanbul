# Karaköy landmarks

```mermaid
flowchart LR
  T[Tersane / Bankalar] --> A[arap-camii] --> K[kamondo-merdivenleri] --- O[osmanli-bankasi]
  P[karakoy-iskelesi] --- R[Rıhtım] --- G[yolcu-gemisi] --- M[istanbul-modern]
  S[parts/shell.ts] --> O
  S --> A
```

| File | What | Source of the sizes |
| --- | --- | --- |
| `kamondo-merdivenleri.ts` | double curved stair of about 1870, 5 m rise | own knowledge, map position |
| `osmanli-bankasi.ts` | Imperial Ottoman Bank (Vallaury, 1892) | map footprint and ground |
| `arap-camii.ts` | church of St. Paul with its bell tower as minaret | map footprint, heights estimated |
| `istanbul-modern.ts` | Renzo Piano's museum of 2023 | map footprint, heights estimated |
| `yolcu-gemisi.ts` | cruise ship of an invented line at the quay | invented, 156 m |
| `karakoy-iskelesi.ts` | ferry pier (kit `glassPier`) | map pier |
