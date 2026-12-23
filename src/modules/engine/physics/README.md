# physics — collisions and moving bodies

Rapier 3D in fixed steps of 1/60 s behind the `physics` service.

```mermaid
flowchart TB
  T[tile layers, landmarks] -->|"addStatic(shapes, at, layer)"| SH[shapes.ts<br/>shapes → colliders] --> W[(Rapier world)]
  V[vehicles, characters, props] -->|"createBody(desc, shapes, { layer, owner })"| PS[physics-system.ts] --> W
  L[layers.ts<br/>who touches whom] --> PS
  W -->|force events| C[contacts.ts<br/>one event per pair and step] --> H[onContact handlers]
  W -->|first touch| RO[run-over.ts<br/>vehicle against person] --> C
  W --> N[safety-net.ts<br/>fell through the world?] -->|back on the ground| W
  Q["raycast · overlapSphere"] --> W
  W --> D[debug-overlay.ts]
```

Order inside a step: `fixedUpdate` of all modules → **step → safety net → contact handlers** → `postFixedUpdate` of all modules.

## Layers

| Layer | Touches |
| --- | --- |
| `terrain` `static` `tunnel` | `vehicle` `character` `prop` |
| `vehicle` `character` `prop` | everything |
| `sensor` | moving bodies, without pushing them; rays see it only when they ask for it |

**Tunnels.** `setUnderground(body, true)` at the portal: the body stops touching `terrain` and stands on `tunnel` colliders.
Wheel rays and character controllers must ignore the terrain too: give them `groupsOf(body)` instead of `groups('vehicle')`.

## Good to know

- **Static shapes:** all boxes, cylinders, spheres and hulls of one `addStatic` call become a single compound collider. 2000 shapes cost
  about 10 ms to add and under 1 ms to remove; one call per tile layer is much better than one call per lamp post. A triangle
  mesh costs about 1 ms per 1000 triangles, so add big ones through `jobs.main`, in pieces.
- **Weight:** `density` in the options, or `desc.setAdditionalMass(kg)` (spread over the shapes, inertia included), or
  `desc.setAdditionalMassProperties(...)` for a custom centre of mass. Without any of them 250 kg/m³.
- A `mesh` on a dynamic body becomes its convex hull; on fixed and kinematic bodies it stays a mesh.
- **Contacts** are hits, not touching: reported when a body changes its speed by more than 0.4 m/s within one step. `impulse`
  (N·s) divided by the mass is that change of speed. If only one side is an entity it is always `a`.
- **Run over:** walking people are kinematic bodies on the `character` layer. A vehicle faster than 2 m/s drives through them, keeps its
  speed, and handlers get one contact with the impulse the person receives (80 kg × closing speed of the vehicle). That works for
  player cars (dynamic) and for traffic (kinematic, moved with `setNextKinematicTranslation`). A slowly rolling car is stopped by people;
  a standing one cannot be pushed by them. After the hit switch the person to a dynamic body (ragdoll) on layer `prop` or `character`.
- Rays see colliders at once, also while the game is paused and before the first step (a step of zero seconds runs in between).
  `ignore` leaves out all bodies of an entity. If you ask `world` directly (shape casts), call `refresh()` first in those cases.
- **Safety net:** a dynamic body that falls faster than 2 m/s, is more than 4 m below the ground and has nothing under it goes back
  on the surface at rest. If the tile there is not loaded it sleeps in the air until it is. F3 counts the rescues.

| File | Purpose |
| --- | --- |
| `physics-system.ts` | the service |
| `shapes.ts` | `ColliderShape` → Rapier, compounds, heightfield layout |
| `layers.ts` | collision table and bit masks |
| `contacts.ts` | force events → `ContactEvent` |
| `run-over.ts` | vehicles and walking people |
| `safety-net.ts` | rescue of lost bodies |
| `debug-overlay.ts` | wireframe near the camera |

Debugging: `?physics-debug` or F3 → *Physics* → *wireframe*. Green terrain, blue static, violet tunnel, orange vehicles, pink
characters, yellow props, white sensors, grey = asleep. Faint lines are behind something.
