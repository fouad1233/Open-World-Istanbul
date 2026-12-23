#!/usr/bin/env node
/** The Atlas: ask where things are. `npm run -s atlas -- help` */
import { openDb, freshDb } from './db.mjs';
import * as city from './ask/city.mjs';
import * as code from './ask/code.mjs';
import { find } from './ask/find.mjs';
import { Out } from './ask/out.mjs';
import * as plan from './ask/plan.mjs';

const HELP = `npm run -s atlas -- <command>     options: -n <rows> (20), --json
 a position is  41.0086,28.98 | xz:420,1270 (world metres) | w123 | "any name"
map
  find <text> [--type building|road|place|landmark|station|neighbourhood|prop|kit|...|shop.bakery]   Turkish letters and typing errors do not matter
  near <position> [radius] [--type building|road|place|bridge|station|shop.]
  building <w123|position>     size, headings (0 = north, clockwise, as in district.json), height, ground, neighbours
  footprint <w123|position> [--heading <deg>|front|axis]     outline in local metres for modelling, -Z = heading
  ground <position>            height, ground class, slope
  road <name> [position]       length, width, lanes, ends
  map <position> [radius] [-o file.png] [--ids] [--size 1200]     picture from above, open it with Read
plan and content
  piece [id]                   plan of one of the 100 pieces: wishes, borders, big buildings, streets, typical floors
  district [id]                what a district folder has and what is still missing
code
  module [id] | service [name] | event [name] | kit [package or export] | prop [text] | who <file or folder>
database
  stats                        numbers and broken references
  sql "<select ...>"           read only; tables: sql "select name, sql from sqlite_master where type = 'table'"
  rebuild                      from nothing (never needed: every command updates what has changed)`;

const MAP = ['world', 'content'], ALL = ['code', 'content', 'world'];
const COMMANDS = {
  find: [ALL, find], near: [MAP, city.near], building: [MAP, city.building], footprint: [MAP, city.footprint], ground: [MAP, city.ground], road: [MAP, city.road],
  map: [MAP, async (...a) => (await import('./draw/map.mjs')).map(...a)],
  piece: [MAP, plan.piece], district: [MAP, plan.district], stats: [ALL, plan.stats],
  module: [['code'], code.module], service: [['code'], code.service], event: [['code'], code.event], kit: [['code'], code.kit], prop: [['content'], code.prop], who: [['code', 'content'], code.who],
  sql: [ALL, sql], rebuild: [ALL, plan.stats],
};
const VALUED = { '-n': 'limit', '--type': 'type', '--heading': 'heading', '-o': 'file', '--size': 'size' };

function sql(db, out, [query]) {
  if (!query) throw new Error('sql "<select ...>"');
  const reader = openDb({ readOnly: true });
  const rows = reader.prepare(query).all();
  if (rows.length) out.line(Object.keys(rows[0]).join(' | '));
  out.rows('rows', rows, (r) => Object.values(r).map((v) => (v instanceof Uint8Array ? `<${v.length} bytes>` : (v ?? '-'))).join(' | '));
  if (!rows.length) out.line('no rows');
}

async function main(argv) {
  const args = [], opts = { limit: 20 };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (VALUED[a]) opts[VALUED[a]] = argv[++i];
    else if (a === '--json' || a === '--ids') opts[a.slice(2)] = true;
    else if (/^--?[a-z]/i.test(a) && a !== '--help' && a !== '-h') throw new Error(`unknown option ${a}; see "help"`);
    else args.push(a);
  }
  opts.limit = Number(opts.limit) || 20;
  const [name = 'help', ...rest] = args;
  if (['help', '--help', '-h'].includes(name)) return console.log(HELP);
  const command = COMMANDS[name];
  if (!command) throw new Error(`unknown command "${name}"; see "help"`);
  // `41.0086, 28.98` and `41.0086 28.98` are one position.
  if (rest.length > 1 && /^-?\d+\.\d+,?$/.test(rest[0]) && /^-?\d+\.\d+$/.test(rest[1])) rest.splice(0, 2, `${rest[0].replace(',', '')},${rest[1]}`);
  const db = await freshDb(command[0], { force: name === 'rebuild' }), out = new Out(opts);
  await command[1](db, out, rest, opts);
  console.log(out.print());
}

process.stdout.on('error', () => process.exit(0));
main(process.argv.slice(2)).then(() => (process.exitCode = 0), (e) => {
  console.error(e.code || !e.message || process.env.ATLAS_TRACE ? e : `atlas: ${e.message}`);
  process.exitCode = 1;
});
