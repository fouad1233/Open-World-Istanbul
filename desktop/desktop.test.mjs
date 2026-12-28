/** Everything of the shell that can be checked without a window: npm test */
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { test } from 'node:test';
import { icns, ico, readPng, tile, writePng } from './icons.mjs';
import serve from './serve.cjs';
import memory from './window-memory.cjs';

const { ADDRESS, answerFrom, fileFor, partOf } = serve;
const root = join(tmpdir(), 'game'), folder = mkdtempSync(join(tmpdir(), 'owi-desktop-'));

test('addresses lead to files of the game and nowhere else', () => {
  assert.equal(fileFor(root, ADDRESS), join(root, 'index.html'));
  assert.equal(fileFor(root, `${ADDRESS}?quality=low#x`), join(root, 'index.html'));
  assert.equal(fileFor(root, `${ADDRESS}worlds/a%20b.owt?1`), join(root, 'worlds', 'a b.owt'));
  for (const bad of ['../secret', '%2e%2e/secret', '..%2fsecret', 'a/..%5c..%5c..%5csecret', '%']) {
    const file = fileFor(root, ADDRESS + bad);
    assert.ok(file === null || file.startsWith(root + sep), `${bad} -> ${file}`);
  }
  assert.equal(fileFor(root, 'owi://game/other/x'), null);
});

test('the radio gets the part of the song it asks for', async () => {
  assert.deepEqual(partOf('bytes=0-', 10), [0, 9]);
  assert.deepEqual(partOf('bytes=4-99', 10), [4, 9]);
  assert.equal(partOf('bytes=10-', 10), null);
  assert.equal(partOf(null, 10), null);
  writeFileSync(join(folder, 'song.mp3'), '0123456789');
  const answer = answerFrom(folder, () => assert.fail('a part was wanted'));
  const part = await answer(new Request(`${ADDRESS}song.mp3`, { headers: { range: 'bytes=3-5' } }));
  assert.equal(part.status, 206);
  assert.equal(part.headers.get('content-range'), 'bytes 3-5/10');
  assert.equal(await part.text(), '345');
  assert.equal((await answer(new Request(`${ADDRESS}none.mp3`, { headers: { range: 'bytes=0-' } }))).status, 404);
});

test('the window comes back where it was, unless its screen is gone', () => {
  const file = join(folder, 'window.json'), screens = [{ x: 0, y: 25, width: 1440, height: 800 }], bounds = { x: 100, y: 60, width: 1000, height: 600 };
  const win = (at) => ({ getNormalBounds: () => at, isMaximized: () => false, isFullScreen: () => true });
  assert.deepEqual(memory.recall(file, screens).bounds, { width: 1280, height: 720 });
  memory.remember(file, win(bounds));
  assert.deepEqual(memory.recall(file, screens), { bounds, maximized: false, fullScreen: true });
  memory.remember(file, win({ ...bounds, x: 2000 }));
  assert.deepEqual(memory.recall(file, screens), { bounds: { width: 1280, height: 720 }, maximized: false, fullScreen: true });
  writeFileSync(file, '{"bounds":');
  assert.equal(memory.recall(file, screens).fullScreen, false);
});

test('icons hold all their sizes', () => {
  const picture = readPng(readFileSync(new URL('../public/icons/icon-512.png', import.meta.url)));
  assert.deepEqual(readPng(writePng(picture)), picture);
  const small = tile(picture, 64, 0.8, 0.2), alpha = (x, y) => small.rgba[(y * 64 + x) * 4 + 3];
  assert.deepEqual([alpha(0, 0), alpha(32, 32), alpha(32, 5), alpha(32, 8)], [0, 255, 0, 255]);
  const windows = ico(picture), mac = icns(picture);
  assert.equal(windows.readUInt16LE(4), 7);
  for (let i = 0; i < 7; i++) assert.equal(windows.toString('latin1', windows.readUInt32LE(18 + i * 16) + 1, windows.readUInt32LE(18 + i * 16) + 4), 'PNG');
  assert.equal(mac.readUInt32BE(4), mac.length);
});
