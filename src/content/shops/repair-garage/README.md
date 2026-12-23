# repair-garage

Oto tamirhane (repair garage). Covers: `shop.car_repair`, `shop.tyres`, `shop.car_parts`, `shop.motorcycle_repair`, `shop.car_services`, `amenity.car_wash`, `amenity.vehicle_inspection`.

```mermaid
flowchart LR
  I["index.ts<br/>names, stock, hours, words"] --> M[module shops]
  M --> S[sign, door, panel, map]
```

Fields: [`../README.md`](../README.md).
