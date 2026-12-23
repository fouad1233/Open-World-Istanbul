/** Standard gamepad -> key values. */

/** Order of `Gamepad.buttons` in the "standard" mapping. */
const BUTTONS = ['PadA', 'PadB', 'PadX', 'PadY', 'PadLB', 'PadRB', 'PadLT', 'PadRT', 'PadBack', 'PadStart', 'PadL3', 'PadR3', 'PadUp', 'PadDown', 'PadLeft', 'PadRight', 'PadGuide'] as const;

const INNER = 0.16, OUTER = 0.94;
const TRIGGER_DEAD = 0.05;

/** Round dead zone: a slight tilt stays slight in every direction, diagonals reach full deflection. */
export function stick(x: number, y: number, out: { x: number; y: number }): { x: number; y: number } {
  const l = Math.hypot(x, y);
  const k = l <= INNER ? 0 : Math.min(1, (l - INNER) / (OUTER - INNER)) / l;
  out.x = x * k;
  out.y = y * k;
  return out;
}

const point = { x: 0, y: 0 };

/** Writes every button and stick of the first connected pad; returns false without one. Stick y is positive upwards. */
export function readGamepad(pads: ReadonlyArray<Gamepad | null>, set: (key: string, value: number) => void): boolean {
  let pad: Gamepad | null = null;
  for (const p of pads) if (p?.connected && (!pad || (p.mapping === 'standard' && pad.mapping !== 'standard'))) pad = p;
  if (!pad) return false;
  for (let i = 0; i < BUTTONS.length; i++) {
    const v = pad.buttons[i]?.value ?? 0;
    set(BUTTONS[i]!, v < TRIGGER_DEAD ? 0 : v);
  }
  stick(pad.axes[0] ?? 0, -(pad.axes[1] ?? 0), point);
  set('PadLX', point.x);
  set('PadLY', point.y);
  stick(pad.axes[2] ?? 0, -(pad.axes[3] ?? 0), point);
  set('PadRX', point.x);
  set('PadRY', point.y);
  return true;
}
