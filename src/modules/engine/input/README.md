# input — keys, mouse, gamepad, touch

One service, `input`. Modules ask for actions (`jump`) and axes (`steer`); which key that is, nobody else knows.

```mermaid
flowchart LR
  B[browser.ts<br/>DOM events, pointer lock, focus] -->|"keyDown · mouseMove"| S[input-system.ts<br/>one state per key, one poll per frame]
  G[gamepad.ts<br/>dead zones] --> S
  I["inject(source, state)<br/>touch, tests"] --> S
  V["turn(x, y)<br/>a finger turns the view"] --> S
  T[bindings.ts<br/>context × action → keys] --> S
  C["settings.keys"] <--> T
  S --> A["axis · down · pressed · released · look"]
  L[labels.ts<br/>key names, plain letters] --> P["label('jump') → Boşluk"]
  B -->|onLetter| L
```

## Good to know

- The devices are read in the first hook of a frame, before every other module. `pressed` is true during that whole frame, in `fixedUpdate`
  too, but a frame may have no fixed step at all: note a press in `update`, or in whichever hook comes first.
- A press belongs to the key. When the context changes, presses of that frame are used up: the Escape that opened a menu does not close it.
- `push('car')` when the player takes the wheel, call the result when they get out. Contexts may end in any order.
- **View:** use `input.look` (radians of this frame). `axis('look-x')` is only a rate for things like map panning.
- **Signs** of the axes: head of `src/contracts/ext/input.ts`.
- Letters for cheat codes come from `KeyboardEvent.key` without Turkish marks, movement from `KeyboardEvent.code`: WASD stays in its place on
  F keyboards and French boards, and `label` shows the letter that is printed there.
- Escape ends the pointer lock and the browser keeps that key press for itself; it is reported as `pause` anyway.
- Ctrl crouches and Ctrl+W closes the tab: while Ctrl is down the page asks before it closes.
- Tests: `input.inject('test', { axes: { 'move-y': 1 }, actions: { sprint: true } })`, `input.inject('test', null)`.

## Default keys

| | On foot | Car, boat, train | Aircraft |
| --- | --- | --- | --- |
| W S A D | walk (Alt = stroll) | throttle, brake, steer | throttle, brake; plane: roll, helicopter: turn |
| arrows | walk | throttle, brake, steer | nose down and up, roll |
| Space · Shift | jump · sprint | handbrake · boost | – · boost |
| C, Ctrl | crouch, dive | C look back | C look back |
| E · F | use · get in | use · get out | rudder (Q E) · get out |
| mouse | L attack, R aim, wheel weapon | wheel distance | wheel distance |
| R · H · G · B | reload · put away · – · gesture | radio (T back) · horn · siren · – | radio · – · gear · flaps |
| V L M Tab I P Esc F3 | camera, lights, map, phone, backpack, photo, pause, developer panel | same | same |

Gamepad: left stick moves, right stick looks, A jump/handbrake, L3 sprint, B crouch, X use, Y get in, triggers aim and shoot or brake and throttle.

| File | Purpose |
| --- | --- |
| `input-system.ts` | the service |
| `bindings.ts` | table of keys per context, changes of the player |
| `browser.ts` | everything that touches the DOM |
| `gamepad.ts` | standard gamepad → keys |
| `labels.ts` | names of keys, letters without marks, what is written on the buttons of the `touch` module |

Debugging: F3 → *Input* shows context, device and movement.
