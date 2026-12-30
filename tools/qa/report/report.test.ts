import { describe, expect, it } from 'vitest';

/** The tools are plain JavaScript without type declarations. */
const use = (file: string): Promise<any> => import(new URL(file, import.meta.url).pathname);
const { districtsOf, dueTests } = await use('./due.mjs'), { limits } = await use('./limits.mjs'), { judgeText } = await use('./text.mjs');

const nothing = { diff: () => '', size: () => 100 };
const refused = (changes: Array<[state: string, file: string]>, diffs: Record<string, string> = {}): string[] =>
  limits(changes.map(([state, file]) => ({ state, file })), { ...nothing, diff: (f: string) => diffs[f] ?? '' }).map((f: { stop: boolean; text: string }) => `${f.stop ? 'stop' : 'look'} ${f.text.slice(0, 26)}`);

describe('due tests', () => {
  it('a district needs its own tests and those that look at landmarks from outside', () => {
    const due = dueTests(['src/content/districts/gebze-gtu/landmarks/ana-kapi.ts', 'docs/pictures/x.jpg'])!;
    expect(due.paths).toEqual(['src/content/districts/gebze-gtu', 'src/modules/engine/landmarks', 'src/modules/engine/world', 'tools/geo/gateways']);
    expect(districtsOf(['src/content/districts/gebze-gtu/district.json', 'README.md'])).toEqual(['gebze-gtu']);
  });

  it('a module needs its folder, the roots need everything, documents need nothing', () => {
    expect(dueTests(['src/modules/ui/map/index.ts'])!.paths).toEqual(['src/modules/ui/map']);
    expect(dueTests(['src/kit/plants/crown.ts', 'src/modules/ui/map/index.ts'])).toMatchObject({ paths: [], why: expect.stringContaining('src/kit/plants/crown.ts') });
    expect(dueTests(['CONTRIBUTING.md', 'docs/district-guide.md', '.github/ISSUE_TEMPLATE/fault.yml'])).toBeNull();
  });
});

describe('limits', () => {
  it('keeps films, frames, ready-made models and packages out', () => {
    expect(refused([['A', 'walk.mp4'], ['A', 'src/content/districts/x/frame.png'], ['A', 'docs/pictures/new.jpg']])).toEqual(['stop films, archives and ready-', 'stop pictures do not belong her']);
    expect(refused([['M', 'package.json']], { 'package.json': '+    "left-pad": "^1.0.0",' })).toEqual(['stop no new or changed npm pack']);
    expect(refused([['M', 'package.json']], { 'package.json': '+    "report": "node tools/qa/report.mjs",\n-  "version": "0.1.0",' })).toEqual([]);
  });

  it('sees tests that are switched off or gone, and dice in the world', () => {
    expect(refused([['M', 'src/a.test.ts'], ['D', 'src/b.test.ts']], { 'src/a.test.ts': `+  it${'.'}skip('x', () => {});` })).toEqual(['stop tests are switched off or ', 'stop tests are deleted: `src/b.']);
    expect(refused([['M', 'src/kit/x.ts'], ['M', 'src/kit/x.test.ts']], { 'src/kit/x.ts': '+const a = Math.random();', 'src/kit/x.test.ts': '+const a = Math.random();' })).toHaveLength(1);
  });

  it('wants the source of map files and of assets, and shows changed contracts', () => {
    expect(refused([['M', 'public/worlds/istanbul/tiles/1_1.owt']])).toHaveLength(1);
    expect(refused([['M', 'public/worlds/istanbul/tiles/1_1.owt'], ['M', 'worlds/istanbul/measured.json']])).toEqual([]);
    expect(refused([['A', 'public/sounds/gull.mp3']])).toHaveLength(1);
    expect(refused([['A', 'public/sounds/gull.mp3'], ['M', 'public/sounds/README.md']])).toEqual([]);
    expect(refused([['M', 'src/contracts/tile.ts']], { 'src/contracts/tile.ts': '-  xz: Float32Array;\n+  xz: number[];' })[0]).toMatch(/^look/);
    expect(refused([['M', 'src/contracts/tile.ts']], { 'src/contracts/tile.ts': '-  /** Old words. */\n+  /** New words. */\n+  more?: number;' })).toEqual([]);
  });
});

describe('text of a pull request', () => {
  const sha = 'a'.repeat(40), branch = { files: ['src/content/districts/x/landmarks/y.ts'], isPart: () => true, since: (): string[] => [] };
  const good = `## What and why\n\nThe tower was too low and had no balcony; measured from the film in the issue.\n\nFixes #12\n\n## Pictures\n\n| ![before](https://a/1.png) | ![after](https://a/2.png) |\n\n## Report\n\n<!-- report ${sha} complete -->\n\n## Not tried\n\nNobody drove past it at night.\n\n## Promises\n\n- [x] I looked at every picture\n`;
  const wrong = (text: string, more = {}): string[] => judgeText(text, { ...branch, ...more }).filter((t: { ok: boolean }) => !t.ok).map((t: { name: string }) => t.name);

  it('is good when everything is there', () => expect(wrong(good)).toEqual([]));

  it('names what is missing', () => {
    expect(wrong('Please merge')).toEqual(['Text: what and why', 'Text: issue', 'Text: pictures', 'Text: report', 'Text: not tried', 'Text: promises']);
    expect(wrong(good.replace('![before](https://a/1.png)', ''))).toEqual(['Text: pictures']);
    expect(wrong(good.replace('- [x]', '- [ ]'))).toEqual(['Text: promises']);
    expect(wrong(good.replace('complete -->', 'not complete -->'))).toEqual(['Text: report']);
  });

  it('asks for a new report when code changed after it, and for no pictures when nothing shows', () => {
    expect(wrong(good, { since: () => ['src/content/x.ts'] })).toEqual(['Text: report']);
    expect(wrong(good, { since: () => ['README.md'] })).toEqual([]);
    expect(wrong(good.replaceAll('![', '['), { files: ['tools/atlas/cli.mjs'] })).toEqual([]);
    expect(wrong(good.replace(/\| !.*\n/, 'Nothing to see: only the search of the map got faster\n'))).toEqual([]);
  });
});
