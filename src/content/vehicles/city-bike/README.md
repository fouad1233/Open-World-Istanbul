# city-bike — the municipal hire bicycle

"Bisiklo Şehir 3" (invented): turquoise step-through frame with a fat low tube, wire basket, closed chain case,
white skirt guard with the city's name and the bike's number, full mudguards, lamps and a stand.

```mermaid
flowchart LR
  F[front: wheel, fork, bar, basket, lamp] --> D[bikeDef]
  T[frame + saddle] & C[drive: crank, chain case, skirt guard] & R[rear: wheel, rack, light] --> D --> V[VehicleDef]
```

Pedals are the node `crank`. Kit: [`src/kit/vehicle`](../../../kit/vehicle/README.md).
