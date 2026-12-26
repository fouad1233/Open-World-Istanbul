# boats

Everything that floats, from the jet ski to the ferry: buoyancy, planing, propeller, rudder, wind, current, grounding, mooring, wakes, spray and the helm display. Registers the controller for `boat` with the `vehicles` module and provides the service `currents`.

```mermaid
flowchart LR
  V[vehicles] -- "registerController('boat')" --> BC[boat-controller]
  C["vehicle.controls"] --> BC
  SV["sea-view<br/>waves, depth, wind"] --> D
  BC --> D[boat-dynamics] & M["mooring<br/>quay lines, anchor"]
  H["hull<br/>float columns"] --> D
  E["engine<br/>thrust, resistance"] --> D
  D & M --> F[rigid-frame] -- impulse --> B[(Rapier body)]
  BO["bosphorus<br/>surface current"] --> SV & CS{{currents}}
  BC --> P[helm-panel] & X["boat-effects<br/>wake, spray, splash"] & BP[boat-parts]
```

## At the helm

| | Keyboard | Gamepad |
| --- | --- | --- |
| ahead / astern | W / S or ↑ / ↓ | RT / LT |
| rudder | A / D or ← / → | left stick |
| anchor or lines, at low speed | hold Space | RB |
| horn | H | |

A boat has no brakes: go astern. Left without a driver it ties itself up when a quay is near, otherwise it drops its anchor in up to 40 m of water. Keys come from `input`; the first time at a helm `ui:help` explains them.

## Physics

- *Hull.* A grid of columns with the draught, length and beam of `BoatPhysics`; each one feels its own water height, so waves lift, pitch and roll the boat. The stiffness is solved so that the boat rests exactly at its draught. The controller owns the mass; colliders have none.
- *Speed.* Resistance with a hump before planing; the power is fitted so that the top speed is exact. `planing` 1 lifts the bow, flattens out and slams; 0 stays level.
- *Steering.* The rudder needs flow or the wash of the propeller; an outboard turns its thrust. Boats that plane lean into the turn, ships lean out a little.
- *Sea.* Wind pushes on the freeboard. In a lodos small boats take water over the side (`flood`), and may capsize when they lie across the waves. Stay slow, keep the bow to the waves.
- *Shallow water.* The bed holds the keel softly; `aground` until enough thrust frees it.

**Current.** `ctx.services.get('currents').at(x, z)`: surface water from the Black Sea to Marmara, about 1 m/s, up to 2 m/s off Akıntıburnu, Kandilli and Rumeli Hisarı, with weak back eddies in the bays. Poyraz makes it faster, a strong lodos stops it or turns it round. The picture of the water (`water` module) has its own finer map with the same direction.

## Files

| File | Job |
| --- | --- |
| `index.ts` | wiring, first lesson, debug values |
| `hull.ts`, `engine.ts`, `boat-dynamics.ts` | columns; thrust and resistance; all forces |
| `mooring.ts` | lines and anchor |
| `boat-controller.ts` | one boat |
| `bosphorus.ts` | current as a vector field |
| `berths.ts` | moored boats near the player ride the waves, the others sleep as `parked`; so does one that lies inside another hull, otherwise both would fly through the air |
| `sea-view.ts` | sea and shore from services that may be missing |
| `rigid-frame.ts` | position, axes and collected forces of a body (same file as in `aircraft`: modules do not import each other) |
| `boat-effects.ts`, `boat-parts.ts` | wake, spray; propeller, rudder, outboard, radar of the model |
| `helm-panel.ts` | heading, knots, depth, wind and current around the hull |
| `test-bench.ts`, `*.test.ts` | Rapier in Node with a sea of its own |

## Debugging

F3 → *Boats* shows knots through the water, `wet` (1 = at rest, about 0.3 when planing) and the bow angle. A boat that rides too deep has a wrong `draft` for its `mass`, `length` and `beam`: the hull is made fuller or finer to fit, so compare the picture with the waterline y = 0 of the model.
