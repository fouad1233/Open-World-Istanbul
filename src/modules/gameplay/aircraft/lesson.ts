import type { AxisId, InputService, LocalText } from '@contracts';
import '@contracts/ext/input.ts';

/** What to press, the first time somebody sits in a plane or helicopter. Named after the device in the hand. */
export function lesson(kind: 'plane' | 'helicopter', floats: boolean, retractable: boolean, input: InputService | undefined): LocalText {
  const touch = input?.device === 'touch';
  if (kind === 'helicopter') {
    if (touch) return { tr: 'Sağdaki kolla yüksel ve alçal, soldakiyle o yöne yat. Bırakırsan havada asılı kalır.', en: 'The right lever climbs and sinks, the left stick leans the machine. Let go and it hovers.' };
    const [up, down, ahead, back, left, right] = [key(input, 'collective', '+'), key(input, 'collective', '-'), key(input, 'pitch', '-'), key(input, 'pitch', '+'), key(input, 'yaw', '+'), key(input, 'yaw', '-')];
    const sides = pair(key(input, 'roll', '-'), key(input, 'roll', '+'));
    return {
      tr: `${up} yüksel, ${down} alçal. ${pair(ahead, back)} ileri geri, ${sides} yana, ${pair(left, right)} dön. Hepsini bırakırsan helikopter havada asılı kalır.`,
      en: `${up} to climb, ${down} to sink. ${pair(ahead, back)} forwards and back, ${sides} sideways, ${pair(left, right)} to turn. Let go of everything and it hovers.`,
    };
  }
  if (touch) return { tr: 'Gazı sonuna kadar aç, hız alınca levyeyi çek. Bırakınca uçak kendini düzeltir.', en: 'Full throttle, and pull the stick once you are fast. Let go and the plane levels itself.' };
  const [gas, brake, pull] = [key(input, 'throttle', '+'), key(input, 'brake', '+'), key(input, 'pitch', '+')], bank = pair(key(input, 'roll', '-'), key(input, 'roll', '+'));
  const from: LocalText = floats ? { tr: 'suda', en: 'on the water' } : { tr: 'pistte', en: 'on the runway' };
  const wheels: LocalText = retractable ? { tr: ', {gear} tekerler', en: ', {gear} the wheels' } : { tr: '', en: '' };
  return {
    tr: `${gas} ile gazı aç, ${from.tr} hızlanınca ${pull} ile kalk. ${bank} yatırıp döndürür, ${brake} gazı keser ve fren yapar. {flaps} flap${wheels.tr}. İnişte gazı kes, burnu hafif kaldır.`,
    en: `Open the throttle with ${gas}, gather speed ${from.en} and lift off with ${pull}. ${bank} to bank and turn, ${brake} for less power and brakes. {flaps} flaps${wheels.en}. To land, cut the power and raise the nose a little.`,
  };
}

/** A stick is one name for both directions. */
const pair = (a: string, b: string): string => (a === b ? a : `${a} / ${b}`);

/** Name of the key that moves an axis one way, on the device in use. */
function key(input: InputService | undefined, axis: AxisId, sign: '+' | '-'): string {
  const pad = input?.device === 'gamepad', keys = input?.bindings()[axis] ?? [];
  const found = keys.find((k) => k.startsWith(sign) && k.slice(1).startsWith('Pad') === pad) ?? keys.find((k) => k.slice(1).startsWith('Pad') === pad);
  return found ? (input?.keyLabel?.(found.slice(1)) ?? found.slice(1)) : '?';
}
