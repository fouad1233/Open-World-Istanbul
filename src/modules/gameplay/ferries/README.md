# ferries — the sea is a street

17 ferry lines with 42 ships run between their real piers by timetable: vapurs, motor boats, sea buses, the car ferry, the Bosphorus tour, the islands, the Golden Horn. Tankers and container ships pass the strait in both directions, fishing boats lie at anchor. The player walks aboard over the gangway, drinks tea on deck while the gulls of `animals` follow, or takes the wheel. Joins the `transit` service of `trains`.

```mermaid
flowchart LR
  D["data/make_routes.py<br/>berths and courses"] --> J[(routes.json)] --> S["sea/<br/>courses, timetable, rules of the road"]
  S --> P["port.ts<br/>who is near, berths, stolen ships"] --> V["vessel/<br/>ship, gangway, ropes, people"]
  P --> TS{{transit}}
  V --> VS[(vehicles)] & W[water: wake]
  Q["passage.ts<br/>ticket, voice, seats, tea"] --> P
  A["anglers.ts<br/>small boats at anchor"] --> VS
```

- **Clock.** Every ship is a few numbers (`Voyage`) that move in the whole city; within 2.6 km it becomes a kinematic vehicle, big ships within 4.2 km.
- **Rules of the road.** `sea/traffic.ts`: everybody looks 105 s ahead along the known courses; the lower rank goes to starboard or takes off way. The player's boat outranks all.
- **At the pier.** Gangway and ropes are built when a ship has landed: outwards from the gate until there is ground. Horn 9 s before departure.
- **On and off.** `F` at the gangway, on the quay as on deck: `vessel/gangway.ts` gives the player the way, and the ship waits for whoever is on it. Without a gangway `F` only says where the ship calls next.
- **The wheel.** `Hold E` in the wheelhouse: the ship becomes dynamic and `boats` moves it. The line gets a new ship when the thief is 1.5 km away or after ten minutes.
- Ships without a vehicle pack (car ferry, sea bus, tanker, container ship) are drawn from `@kit/boat` by the job `ferries/ship`: one can walk on them but not steer. When a pack `car-ferry` or `sea-bus` appears it is used by itself (`FLEET` in `vessel/vessel.ts`).

**Debugging:** F3 → *Ferries*. `npx vitest run src/modules/gameplay/ferries`: six hours at sea with all ships, `F` at every berth of every line (`boarding.test.ts`), and a crossing with the real player. In a whole simulated day the boxes round two hulls overlap for 185 ship seconds, nearly all beside moored ships at Eminönü, Üsküdar and Beşiktaş.
