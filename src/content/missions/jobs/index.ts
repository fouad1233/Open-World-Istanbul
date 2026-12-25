import type { MissionDef } from '@contracts';
import '@contracts/ext/missions.ts';
import { ambulance } from './ambulance.ts';
import { courier } from './courier.ts';
import { dolmus } from './dolmus.ts';
import { fishing, photo, simit } from './on-foot.ts';
import { ferry, tram } from './sea-and-rail.ts';
import { taxi } from './taxi.ts';
import { tow } from './tow.ts';
import { wedding } from './wedding.ts';

export default [taxi, dolmus, courier, ferry, tram, tow, fishing, simit, photo, wedding, ambulance] satisfies MissionDef[];
