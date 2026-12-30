/**
 * Runs behind the game's own script inside the program (`try.mjs` puts it there) and plays the first minute: start screen, new game, the city stands,
 * some steps with the keyboard, saving and reading back. Every line `[first-minute] {...}` is a result. Ends the program by itself.
 */
(async () => {
  const host = globalThis.__native.sys, born = performance.now(), result = {};
  const sleep = (ms) => new Promise((done) => setTimeout(done, ms)), seconds = () => Number(((performance.now() - born) / 1000).toFixed(1));
  const say = (some) => (Object.assign(result, some), console.log(`[first-minute] ${JSON.stringify(some)}`));
  const until = async (what, limit, name) => {
    for (const end = performance.now() + limit * 1000; !what(); await sleep(200)) if (performance.now() > end) throw new Error(`${name}: not after ${limit} s`);
  };
  const button = (text) => [...document.querySelectorAll('button')].find((b) => b.textContent.includes(text));
  const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, key: code.replace('Key', '').toLowerCase(), bubbles: true }));
  const service = (name) => globalThis.owi.services.tryGet(name);
  /** The game has begun and was drawn a few times, no cover lies over it, the ground is there. */
  const stands = () => {
    const { x, z } = service('player').position;
    return globalThis.owi.time.frame > startedAt + 6 && !service('loading')?.visible && service('world').isReady(x, z, 100);
  };
  let startedAt = Infinity;
  try {
    await until(() => globalThis.owi && service('menus')?.current === 'start', 300, 'start screen');
    const { gpu } = service('render');
    say({ secondsToStart: seconds(), card: gpu, agent: navigator.userAgent });
    say({ notRunning: [...globalThis.owi.reports.values()].filter((r) => r.state !== 'running').map((r) => `${r.id} ${r.state}: ${r.reason ?? ''}`) });
    globalThis.owi.events.on('game:started', () => (startedAt = globalThis.owi.time.frame));
    await sleep(3000);
    button('Yeni oyun').click();
    await until(stands, 600, 'city');
    say({ secondsToCity: seconds() });
    button('Eğitimi geç')?.click();
    await until(stands, 60, 'city after the question');
    const time = globalThis.owi.time, first = time.frame, begin = performance.now();
    await sleep(10000);
    const { stats, size, quality } = service('render');
    say({ framesPerSecond: Number((((time.frame - first) * 1000) / (performance.now() - begin)).toFixed(1)), quality: quality.level, size, stats, megabytes: Math.round((host.memory?.footprint() ?? 0) / 1e6) });
    const from = { ...service('player').position };
    key('keydown', 'KeyW');
    await sleep(4000);
    key('keyup', 'KeyW');
    const to = service('player').position;
    say({ metresWalked: Number(Math.hypot(to.x - from.x, to.z - from.z).toFixed(1)) });
    const save = service('save');
    if (save) {
      await save.save('3');
      say({ saved: (await save.slots()).filter((s) => s.slot === '3').length === 1, kept: localStorage.length });
    }
    say({ sound: service('audio')?.state ?? typeof AudioContext });
    if (result.notRunning.length) throw new Error('modules do not run');
    if (!(result.metresWalked > 1)) throw new Error('the player does not walk');
  } catch (error) {
    say({ trouble: String(error?.message ?? error) });
  }
  host.exit(result.trouble ? 1 : 0);
})();
