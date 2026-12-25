# ayasofya/landmarks/parts

```mermaid
flowchart LR
  W[walls.ts<br/>colours, round windows, wall] --> B[ayasofya-body.ts<br/>galleries, nave, towers, narthex] & D[ayasofya-dome.ts<br/>arches, crown, half domes, apse] & R[ayasofya-around.ts<br/>minarets, annexes, baptistery, treasury]
  B & D & R --> A[../ayasofya.ts]
  W --> H[../haseki-hurrem-hamami.ts]
  C[cistern-hall.ts<br/>columns, vaults, walkway, Medusa] --> Y[../yerebatan-sarnici.ts]
```

| File | Content |
| --- | --- |
| `walls.ts` | `wall` with cut round windows, `pane` with stone grille, `row` and `triple` of windows |
| `ayasofya-body.ts` | shared measures `W L EAVES NAVE NAVE_H`; walls reach 1.6 m below the floor because the ground is not level |
| `ayasofya-dome.ts` | the crown: 40 windows between 40 piers whose lead caps run into the dome |
| `ayasofya-around.ts` | four different minarets, table `ANNEXES` from the map |
| `cistern-hall.ts` | grid of bays (`bayX`, `bayZ`), walkway loop, positions for the interactions |
