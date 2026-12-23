/** One saved game as text: sections of the modules, checked by a checksum, brought up to date by migrations. */

export type Sections = Record<string, unknown>;
/** `MIGRATIONS[0]` turns version 1 into version 2 and so on. Append only; old saves run through all of them. */
export type Migration = (sections: Sections) => Sections;
export const MIGRATIONS: readonly Migration[] = [];

export interface SaveFile {
  format: 'open-world-istanbul';
  version: number;
  /** `Date.now()`. */
  date: number;
  label: string;
  /** Of `body`, so nothing depends on the order of object keys. */
  checksum: string;
  /** JSON of the sections. */
  body: string;
}

export function pack(sections: Sections, date: number, label: string, migrations = MIGRATIONS): SaveFile {
  const body = JSON.stringify(sections);
  return { format: 'open-world-istanbul', version: migrations.length + 1, date, label, checksum: checksum(body), body };
}

/** Null when the file is damaged or something else. A file from a newer game is read as it is: sections defend themselves. */
export function unpack(file: unknown, migrations = MIGRATIONS): Sections | null {
  if (!isSaveFile(file) || checksum(file.body) !== file.checksum) return null;
  try {
    let sections: unknown = JSON.parse(file.body);
    for (const migrate of migrations.slice(file.version - 1)) sections = migrate(sections as Sections);
    return isRecord(sections) ? sections : null;
  } catch {
    return null;
  }
}

export function isSaveFile(file: unknown): file is SaveFile {
  return isRecord(file) && file.format === 'open-world-istanbul' && Number.isInteger(file.version) && (file.version as number) > 0
    && typeof file.body === 'string' && typeof file.checksum === 'string' && typeof file.label === 'string' && Number.isFinite(file.date);
}

export function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** cyrb53: 53 bits, plenty against broken files. Not meant against cheaters. */
export function checksum(text: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
