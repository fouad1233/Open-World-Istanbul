/** From the names of the game (`AnimationId`) to clips. */
import type { AnimationId } from '../../../contracts/characters.ts';
import type { ClipId } from './clips/index.ts';

/**
 * Clips that mean the same and fit everywhere; the first is the plain one. Clips that need a certain thing or person
 * (`aim.long`, `sit-ride.bicycle`, `lean.rail`, `walk.heels`, ...) are not in here: ask for them by their own id.
 */
export const VARIANTS: Readonly<Record<AnimationId, readonly ClipId[]>> = {
  idle: ['idle', 'idle.watch', 'idle.folded', 'idle.pockets', 'idle.behind'],
  walk: ['walk'], run: ['run'], sprint: ['sprint'], flee: ['flee'],
  crouch: ['crouch'], jump: ['jump'], fall: ['fall'], land: ['land'], swim: ['swim'], tread: ['tread'], climb: ['climb'],
  sit: ['sit', 'sit.crossed', 'sit.forward'], 'sit-ground': ['sit-ground', 'sit-ground.knees'], 'sit-drive': ['sit-drive'], 'sit-ride': ['sit-ride'],
  'sit-eat': ['sit-eat'], 'sit-tea': ['sit-tea'], 'stand-eat': ['stand-eat'], drink: ['drink'],
  talk: ['talk', 'talk.insist', 'talk.direct'], listen: ['listen', 'listen.folded'], wave: ['wave'], phone: ['phone', 'phone.text'], selfie: ['selfie'],
  clap: ['clap'], dance: ['dance', 'dance.ciftetelli'], halay: ['halay'],
  fish: ['fish'], sell: ['sell'], sweep: ['sweep'], cook: ['cook'], carry: ['carry'], 'push-cart': ['push-cart'], lean: ['lean'], 'play-saz': ['play-saz'],
  pray: ['pray'], pet: ['pet'], pickup: ['pickup'],
  punch: ['punch', 'punch.jab', 'punch.hook'], kick: ['kick'], swing: ['swing'], aim: ['aim'], shoot: ['shoot'], reload: ['reload'], throw: ['throw'],
  hit: ['hit', 'hit.head'], knockdown: ['knockdown'], 'get-up': ['get-up'], die: ['die', 'die.front'], 'hands-up': ['hands-up'],
  'enter-car': ['enter-car'], 'exit-car': ['exit-car'],
};

/** Clip for an animation; `pick` (0..1, for example the person's own random number) chooses among equals. */
export function clipFor(animation: AnimationId, pick = 0): ClipId {
  const list = VARIANTS[animation];
  return list[Math.min(list.length - 1, Math.floor(pick * list.length))]!;
}
