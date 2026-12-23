/**
 * Moving water. The surface of the Bosphorus runs from the Black Sea to the Marmara, 1 to 2 m/s and fastest at its bends
 * (Rumeli Hisarı, Kandilli, Akıntıburnu), with weak counter currents along the shores. A strong lodos stops it or turns
 * it round. Provided by the `boats` module; swimmers, floating rubbish and ferries may ask too.
 */
import type { Point3 } from '../common.ts';

export interface CurrentService {
  /** Metres per second at the surface, y = 0. Zero away from the strait. `out` is filled and returned. */
  at(x: number, z: number, out?: Point3): Point3;
}

declare module '../services.ts' {
  interface ServiceMap { currents: CurrentService }
}
