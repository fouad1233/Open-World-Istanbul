import type { ModelBuilderApi } from '@contracts';
import type { TrackScene } from '@contracts/ext/trains.ts';
import { drawScene } from './draw.ts';

/** A gentle curve of 70 m, for a look at the parts: `npm run -s shot -- model src/modules/gameplay/trains/scenery/preview.ts --export hall`. */
function curve(length = 70): Float32Array {
  const n = Math.round(length / 5) + 1, out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const s = (i * length) / (n - 1) - length / 2;
    out.set([(s * s) / 900, 0, -s], i * 3);
  }
  return out;
}
const base: TrackScene = { kind: 'hall', points: curve(), side: -1, height: 1.08, width: 5, open: false, twin: 0, name: 'SİRKECİ', line: 'Marmaray', towards: 'HALKALI', color: '#1d5ba4' };

export const hall = (b: ModelBuilderApi): void => drawScene(b, base);
export const island = (b: ModelBuilderApi): void => drawScene(b, { ...base, open: true, width: 4.4 });
export const tunnel = (b: ModelBuilderApi): void => drawScene(b, { ...base, kind: 'tunnel' });
export const tramStop = (b: ModelBuilderApi): void => drawScene(b, { ...base, kind: 'platform', points: curve(33), side: 1, height: 0.3, width: 2.5, name: 'SULTANAHMET', line: 'T1', color: '#004f7d' });
export const station = (b: ModelBuilderApi): void => drawScene(b, { ...base, kind: 'platform', points: curve(90), side: 1, width: 3.6, name: 'KAZLIÇEŞME' });
export default hall;
