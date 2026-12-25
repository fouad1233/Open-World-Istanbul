import type { AnimationId, LocalText } from '@contracts';

export interface PoseDef {
  id: string;
  name: LocalText;
  animation: AnimationId;
  /** Clip of `@kit/person/motion` when the animation has several. */
  clip?: string;
  hold?: string;
  /** Seconds into the clip where it looks best. */
  at: number;
}

export const POSES: readonly PoseDef[] = [
  { id: 'stand', name: { tr: 'Rahat', en: 'Relaxed' }, animation: 'idle', at: 0.5 },
  { id: 'folded', name: { tr: 'Kollar bağlı', en: 'Arms folded' }, animation: 'idle', clip: 'idle.folded', at: 1 },
  { id: 'wave', name: { tr: 'El salla', en: 'Wave' }, animation: 'wave', at: 0.8 },
  { id: 'selfie', name: { tr: 'Selfie', en: 'Selfie' }, animation: 'selfie', hold: 'phone', at: 1 },
  { id: 'cheer', name: { tr: 'Yaşasın', en: 'Hooray' }, animation: 'hands-up', at: 1 },
  { id: 'simit', name: { tr: 'Simit keyfi', en: 'Simit break' }, animation: 'stand-eat', hold: 'simit', at: 0.9 },
  { id: 'tea', name: { tr: 'Çay iç', en: 'Sip tea' }, animation: 'drink', hold: 'tea', at: 1.1 },
  { id: 'saz', name: { tr: 'Saz çal', en: 'Play the saz' }, animation: 'play-saz', hold: 'saz', at: 0.8 },
  { id: 'dance', name: { tr: 'Çiftetelli', en: 'Belly dance' }, animation: 'dance', clip: 'dance.ciftetelli', at: 1.3 },
  { id: 'halay', name: { tr: 'Halay', en: 'Halay' }, animation: 'halay', at: 0.7 },
  { id: 'ground', name: { tr: 'Yere otur', en: 'Sit down' }, animation: 'sit-ground', clip: 'sit-ground.knees', at: 0.5 },
  { id: 'clap', name: { tr: 'Alkış', en: 'Applause' }, animation: 'clap', at: 0.4 },
];
