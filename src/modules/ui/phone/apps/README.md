# apps — one file, one app

```mermaid
flowchart LR
  F["apps/name.ts<br/>export default ((kit) => app) satisfies AppMaker"] -->|import.meta.glob| I[../index.ts] --> H[home screen]
  H -->|"open(host)"| F
  F -->|"returned function"| C[clean up on leaving]
```

| File | App |
| --- | --- |
| `camera.ts` | puts the phone away and starts photo mode |
| `messages.ts` | conversations with answer buttons |
| `taxi.ts` | call, choose where to, meter, skip, tip |
| `music.ts` | the stations of the `radio` service, on foot too |
| `contacts.ts` | food, cars, repairs, mum |
| `transit.ts` | nearest stops with the next departure; a tap draws the route |
| `bank.ts` | balance and movements of `economy` |
| `weather.ts` | weather now and the next hours from `environment.forecast` |
| `notes.ts` | cheat codes heard so far; a tap runs them |
| `settings.ts` | language, volume, touch controls |
| `gull.ts` | the game *Simit Kapan* |
| `gallery.ts` | pictures of photo mode: look, share, save, delete |

`order` under 10 = bar at the bottom (four places). An app with a second page listens for `phone:back` on its host and calls `preventDefault()`.
