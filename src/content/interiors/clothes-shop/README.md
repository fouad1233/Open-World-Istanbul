# clothes-shop: giyim mağazası

Boutique with dressed figures in the windows, full rails, shoe wall and two cabins.

```mermaid
flowchart LR
  C[cabin: fixture.mirror<br/>clothes panel of the interiors module] -->|new look| L[Fitting in index.ts]
  L --> B[bill.ts<br/>which pieces are new]
  L -->|till, or at the door| E[economy]
  L -->|cannot pay| R[old clothes come back]
  I[index.ts] --> P[parts.ts<br/>rails, table, mannequins, cabins]
```

Everything can be tried on for nothing. The bill counts top, bottom, shoes and hat that differ from what the player came in with; it is paid at the till or on the way out.
