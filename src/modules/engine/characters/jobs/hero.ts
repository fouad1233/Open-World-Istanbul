import { defineJob } from '@core/jobs/index.ts';
import { inflate, parsePeople } from '@kit/person/asset.ts';
import { HeroMixer } from '@kit/person/hero.ts';

let mixer: Promise<HeroMixer> | null = null;

const read = async (url: string): Promise<ReturnType<typeof parsePeople>> => {
  const reply = await fetch(url);
  if (!reply.ok) throw new Error(`${url}: ${reply.status}`);
  return parsePeople(await inflate(new Uint8Array(await reply.arrayBuffer())));
};

export default defineJob<'characters/hero'>(async ({ look, people, fine }) => {
  mixer ??= Promise.all([read(people), read(fine)]).then(([a, b]) => new HeroMixer(a, b)).catch((e: unknown) => {
    // The next look tries again.
    mixer = null;
    throw e;
  });
  const m = await mixer, { position, normal, uv, color, joint, weight, index, height } = m.mix(look);
  const output = { position, normal, uv, color, joint, weight, index, height, pictures: m.pictures(look) };
  return { output, transfer: [position, normal, uv, color, joint, weight, index].map((a) => a.buffer as ArrayBuffer) };
});
