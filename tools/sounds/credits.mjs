/**
 * Names the people whose recordings the game uses: `node tools/sounds/credits.mjs <folder>` reads `sources.json` of the folder that
 * `pack.mjs --real` was given and fills the tables between the two marks in `docs/LICENSES.md` (CC BY: these must be named, the page
 * "Künye" of the game reads that table) and in `public/sounds/README.md` (everybody).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url)), [folder] = process.argv.slice(2);
const OPEN = '<!-- recordings: written by tools/sounds/credits.mjs -->', CLOSE = '<!-- end of recordings -->';
const cell = (text) => String(text).replaceAll('|', '/').replaceAll('`', "'").replace(/[\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim();

/** One entry per recording, not per file: several sounds may come out of one recording. */
const people = new Map();
for (const file of JSON.parse(readFileSync(join(folder, 'sources.json'), 'utf8'))) for (const s of file.sources) {
  if (!s.author || !s.licence || !s.address) throw new Error(`${file.file}: author, licence or address is missing`);
  if (!people.has(s.address)) people.set(s.address, { ...s, ids: new Set() });
  people.get(s.address).ids.add(file.id);
}
const all = [...people.values()].sort((a, b) => a.author.localeCompare(b.author, 'en') || a.address.localeCompare(b.address)), named = all.filter((s) => s.licence.startsWith('CC BY'));

function fill(path, header, rows) {
  const text = readFileSync(ROOT + path, 'utf8'), from = text.indexOf(OPEN), to = text.indexOf(CLOSE);
  if (from < 0 || to < from) throw new Error(`${path}: the marks are missing`);
  const table = [header, header.replace(/[^|]+/g, ' --- '), ...rows].join('\n');
  writeFileSync(ROOT + path, `${text.slice(0, from + OPEN.length)}\n\n${table}\n\n${text.slice(to)}`);
}
const link = (s) => `[${s.address.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')}](${s.address})`;
fill('docs/LICENSES.md', '| Title | Author | Licence | Address |', named.map((s) => `| ${cell(s.title)} | ${cell(s.author)} | ${s.licence} | ${link(s)} |`));
fill('public/sounds/README.md', '| Recording | Title there | Author | Licence | Used in |', all.map((s) => `| ${link(s)} | ${cell(s.title)} | ${cell(s.author)} | ${s.licence} | ${[...s.ids].sort().map((id) => `\`${id}\``).join(', ')} |`));
console.log(`${all.length} recordings by ${new Set(all.map((s) => s.author)).size} people; ${named.length} under CC BY by ${new Set(named.map((s) => s.author)).size}`);
