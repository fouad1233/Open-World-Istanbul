# Landmarks of Galata

```mermaid
flowchart TB
  M[mevlevihane-kapisi<br/>gate house] --> S[galata-mevlevihanesi<br/>dance hall and graves]
  Z[galip-dede-muzikciler<br/>five music shops] --- M
  M -->|Galip Dede Street, down| T[galata-kulesi<br/>tower and square]
  T --- B[bereketzade-cesmesi<br/>fountain at the old wall]
  T -->|Büyük Hendek| N[neve-salom]
  T -->|Galata Kulesi Street, down| P[sen-piyer-kilisesi]
  T -->|Yüksek Kaldırım, down| A[askenaz-sinagogu]
  T -->|Serdar-ı Ekrem| D[dogan-apartmani] --> C[kirim-kilisesi]
```

| File | Remember |
| --- | --- |
| `galata-kulesi.ts` | round walls are built one window at a time; `live` holds the lift; the round room at the top (`parts/tower-top.ts`) is real and two of its arches are open to the gallery |
| `bereketzade-cesmesi.ts` | leans on the wall that the map draws: its back reaches 1.1 m into it |
| `dogan-apartmani.ts` | y = 0 is the foot of the wings, the street is 10.9 m higher; the court is a terrace on a retaining wall |
| `kirim-kilisesi.ts` | the door is 7.3 m above y = 0, the apse stands on a crypt |
| `galata-mevlevihanesi.ts` | brings its own graveyards; a terrain patch levels hall and garden |
| `mevlevihane-kapisi.ts` | replaces the historic house on the street, with an open passage |
| `galip-dede-muzikciler.ts` | kit row houses with instruments from `parts/` |
| `neve-salom.ts`, `askenaz-sinagogu.ts` | fronts from `kit/church`, halls by hand |
| `sen-piyer-kilisesi.ts` | street house, court and church in one model |

Look at one: `node --no-warnings src/modules/engine/landmarks/tools/landmark.mjs views galata/dogan-apartmani`.
