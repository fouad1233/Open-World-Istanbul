/** Answers the page from the files of the web build: no web server, no internet. */
const { readFile } = require('node:fs/promises');
const { join, normalize, sep } = require('node:path');

/** Browsers keep saves and settings per address. Whoever changes this one takes every player's saves away. */
const ADDRESS = 'owi://game/open-world-istanbul/';
const SCHEME = { scheme: 'owi', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true, codeCache: true } };

/** Path of the file behind an address, null for everything outside of the web build. */
function fileFor(root, url) {
  if (!url.startsWith(ADDRESS)) return null;
  let path;
  try {
    path = decodeURIComponent(new URL(url).pathname.slice(new URL(ADDRESS).pathname.length));
  } catch {
    return null;
  }
  const file = normalize(join(root, path || 'index.html'));
  return file.startsWith(root + sep) ? file : null;
}

/** First and last byte of `bytes=0-` and its like, null when the whole file is wanted. */
function partOf(range, length) {
  const [, from, to] = /^bytes=(\d+)-(\d*)$/.exec(range ?? '') ?? [];
  if (from === undefined || Number(from) >= length) return null;
  return [Number(from), Math.min(to ? Number(to) : Infinity, length - 1)];
}

/** `fetchFile` brings a whole file with its content type. */
function answerFrom(root, fetchFile) {
  return async (request) => {
    const file = fileFor(root, request.url), range = request.headers.get('range');
    if (!file) return new Response(null, { status: 404 });
    try {
      if (!range) return await fetchFile(file);
      // Only the radio asks for parts. It jumps into the middle of a song, and Chromium jumps only when it is told the length.
      const all = await readFile(file), part = partOf(range, all.length);
      if (!part) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${all.length}` } });
      return new Response(all.subarray(part[0], part[1] + 1), {
        status: 206,
        headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(part[1] + 1 - part[0]), 'Content-Range': `bytes ${part[0]}-${part[1]}/${all.length}` },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  };
}

module.exports = { ADDRESS, answerFrom, fileFor, partOf, SCHEME };
