/** Wording that a licence wants to see in the game stands between quotation marks in the last column. */
export const demanded = (obligation: string): string => /"([^"]+)"/.exec(obligation)?.[1] ?? '';

/** Reads the table of docs/LICENSES.md, so the credits in the game and the document can never differ. */
export interface LicenceRow {
  what: string;
  source: string;
  licence: string;
  obligation: string;
}

export function parseLicences(markdown: string): LicenceRow[] {
  const plain = (cell: string): string => cell.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/[`*]/g, '').trim();
  return markdown.split('\n').filter((l) => /^\s*\|/.test(l)).slice(2).flatMap((l) => {
    const [what, source, licence, obligation] = l.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map(plain);
    return what && source ? [{ what, source, licence: licence ?? '', obligation: obligation ?? '' }] : [];
  });
}
