# aircraft

Planes and helicopters: the forces of the air, the hand that helps to fly, wheels, floats and skids, damage in flight, moving parts, dust and spray, and the instruments. Registers its controllers for `plane` and `helicopter` with the `vehicles` module and provides the service `flight`.

```mermaid
flowchart LR
  V[vehicles] -- "registerController" --> PC[plane-controller]
  V --> HC[helicopter-controller]
  C["vehicle.controls<br/>player, AI, missions"] --> PC & HC
  S["sky: wind, rays, ground, water"] --> PC & HC
  PC --> E[engine] --> PD
  PC --> PA["plane-assist<br/>stick → climb angle, bank"] --> PD["plane-dynamics<br/>two half wings, tail, fin"]
  PC & HC --> U["undercarriage<br/>wheels on rays"] & W["water-contact<br/>floats, belly"]
  PD & U & W & HC --> F[rigid-frame] -- impulse --> B[(Rapier body)]
  PC & HC --> R[readout] --> FS{{flight}} & P[cockpit-panel]
  PC & HC --> M[moving-parts] & X[aircraft-effects]
```

## How to fly

| | Keyboard | Gamepad |
| --- | --- | --- |
| **Plane** throttle / less power, then brakes | W / S (stays where you leave it) | RT / LT |
| nose down / up | ↑ / ↓ | left stick |
| bank, and nose wheel or water rudder on the ground | A / D, ← / → | left stick |
| rudder | Q / E | LB / RB |
| flaps 0-1-2-3 | B | A |
| wheels in and out | G | D-pad down |
| **Helicopter** climb / sink | W / S | RT / LT |
| forwards / back | ↑ / ↓ | left stick |
| sideways | ← / → | left stick |
| turn | A / D, Q / E | LB / RB |

The keys come from `input` and can be changed there. The first time somebody sits in each kind, `ui:help` explains them with the names of the device in the hand.

**Assisted (setting `flightAssist`, default).** The stick asks for a climb angle (up to 22°) and a bank (up to 60°). Let go, the plane levels off and holds its height; bends are clean; without power it lets the nose sink and glides at about 1.25 × the stall speed (cut the power, let go, and it lands by itself), softens the descent from 60 m on and flares; on the runway it keeps straight. It never goes past the critical angle unless the stick is pulled further than 70 %: then it shakes, stalls and drops its nose, and letting go ends the stall. A helicopter takes the collective as a climb rate and the stick as a lean; with both hands off it brakes, stops over the ground against the wind and holds its height. The sink rate near the ground is limited to what can still be stopped.

**Not assisted.** The stick moves the surfaces, or commands rates in a helicopter, and the collective stays where it is put.

## Physics

- *Plane.* `Airframe` turns the few numbers of `PlanePhysics` into coefficients: the greatest lift comes from the stall speed, the parasite drag from the top speed (solved, so it is exact), the moments from the rates. Each half wing has its own angle and speed, so rolling, yawing and a spin after a one-sided stall come out by themselves. Ground effect lowers the induced drag, the propeller wash gives the tail its grip before the plane moves. Air gets thinner with height.
- *Weight.* A little in front of the main wheels (`WheelDef.steer` marks the nose or tail wheel). Without wheels and floats a tricycle is assumed.
- *Helicopter.* Thrust up to `lift` × weight, 15 % more near the ground, drag fitted to the top speed at 24° of tilt. Rotor needs 6 s to spin up. Dead engine: it sinks at 9 m/s on the windmilling rotor and brakes before the ground.
- *Damage.* `vehicle:crash` far out on a wing takes lift from that wing, at the tail grip from the tail or the tail rotor. Touching down faster than 2.8 m/s hurts, 5.5 m/s breaks the legs. Below 420 of health the engine coughs, below 200 it stops. `repair()` mends everything.

## Files

| File | Job |
| --- | --- |
| `index.ts` | wiring, switches of the player, debug values |
| `airframe.ts`, `plane-dynamics.ts` | coefficients; air forces |
| `plane-assist.ts` | control law |
| `plane-controller.ts`, `helicopter-controller.ts` | one vehicle each |
| `engine.ts`, `undercarriage.ts`, `water-contact.ts` | lever and power; wheels; floats |
| `sky.ts` | the world as an aircraft feels it, every service optional |
| `rest.ts` | notices that nobody needs the aircraft any more, then it is `parked` |
| `rigid-frame.ts` | position, axes and collected forces of a body |
| `moving-parts.ts`, `aircraft-effects.ts` | nodes of the model (names: `src/contracts/ext/flight.ts`; `<name>.blur` = veil of a fast propeller or rotor, see `@kit/aircraft`); dust, spray, rubber smoke |
| `readout.ts`, `cockpit-panel.ts`, `lesson.ts` | service `flight`; display; first lesson |
| `test-bench.ts`, `aircraft.test.ts` | Rapier in Node, with a trainer, seaplane, jet and helicopter |

Node names for models are in [`contracts/ext/flight.ts`](../../../contracts/ext/flight.ts).

## Debugging

F3 → *Aircraft* shows angle of attack, stall and height, and switches the assistance. If a plane does not leave the ground, look at `angle`: it needs about 8° at the stall speed × 1.1. If it nods on its wheels, the main wheels are too close to the middle. `body.applyImpulse` before a step makes Rapier rise about 6 cm/s against gravity; that is why both assistants hold a height, not only a climb rate of 0.
