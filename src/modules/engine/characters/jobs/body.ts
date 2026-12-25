import { defineJob } from '@core/jobs/index.ts';
import { inflate, parsePeople } from '@kit/person/asset.ts';
import { BodyMixer } from '@kit/person/mixer.ts';
import { packBody } from '../pack.ts';

let mixer: Promise<BodyMixer> | null = null;

const load = async (url: string): Promise<BodyMixer> => {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`${url}: ${reply.status}`);
  return new BodyMixer(parsePeople(await inflate(new Uint8Array(await reply.arrayBuffer()))));
};

export default defineJob<'characters/body'>(async ({ look, lod, url }) => {
  mixer ??= load(url).catch((e: unknown) => {
    // The next body tries again.
    mixer = null;
    throw e;
  });
  const output = packBody((await mixer).mix(look, lod), lod);
  return { output, transfer: [output.vertices.buffer, output.skin.buffer, output.corners.buffer] as ArrayBuffer[] };
});
