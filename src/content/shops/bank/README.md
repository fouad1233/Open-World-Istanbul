# bank

Banka (bank). Covers: `amenity.bank`, `amenity.atm`, `amenity.bureau_de_change`, `amenity.money_transfer`, `amenity.payment_centre`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
