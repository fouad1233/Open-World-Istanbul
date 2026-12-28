/** Wording that a licence wants to see in the game stands between quotation marks in the last column. */
export const demanded = (obligation: string): string => /"([^"]+)"/.exec(obligation)?.[1] ?? '';

/** Reads the first table of docs/LICENSES.md, so the credits in the game and the document can never differ. */
export interface LicenceRow {
  what: string;
  source: string;
  licence: string;
  obligation: string;
}

/** Cells of the table under the heading `title` ("" = before the first one), without its head. */
function table(markdown: string, title: string): string[][] {
  const plain = (cell: string): string => cell.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').trim();
  const part = markdown.split(/^## /m).find((p, i) => (title ? i > 0 && p.startsWith(title) : i === 0)) ?? '';
  return part.split('\n').filter((l) => /^\s*\|/.test(l)).slice(2).map((l) => l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(plain));
}

export function parseLicences(markdown: string): LicenceRow[] {
  return table(markdown, '').flatMap(([what, source, licence, obligation]) => {
    return what && source ? [{ what, source, licence: licence ?? '', obligation: obligation ?? '' }] : [];
  });
}

/** Somebody's recording, with the name beside it. */
export interface Recording {
  title: string;
  author: string;
  licence: string;
  address: string;
}
/** `title` = heading of the table: `Recordings under CC BY` for the sounds, `Music` for the radio. */
export const parseRecordings = (markdown: string, title: 'Recordings under CC BY' | 'Music'): Recording[] =>
  table(markdown, title).map(([title = '', author = '', licence = '', address = '']) => ({ title, author, licence, address }));
