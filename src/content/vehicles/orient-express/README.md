# orient-express

"Şark Ekspresi", three carriages: fourgon, dining car and sleeper in navy and cream with raised brass letters. No locomotive; pull it with
`steam-locomotive`. Built with `railCar` of [`kit/rail`](../../../kit/rail/README.md).

```mermaid
flowchart LR
  J[vehicle.json] --> I[index.ts: couple] --> D[RailVehicleDef]
  S["shell.ts: carriage<br/>livery, letters, bogies, gangways"] --> C["cars.ts<br/>fourgon, restaurant, sleeper"] --> I
  K[kit/rail] --> S
```

| File | What |
| --- | --- |
| `shell.ts` | everything the three cars share |
| `cars.ts` | windows and rooms of each car |

The set has no cab: the anchor `seat.driver` stands in the fourgon (the game needs one driver).
Debugging: `npm run -s shot -- model src/content/vehicles/orient-express/index.ts --views front-right,right`.
