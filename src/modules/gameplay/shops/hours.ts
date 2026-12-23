/** Opening hours are clock hours; `closes` before `opens` means after midnight, 0 to 24 is always. */
export interface Hours {
  opens: number;
  closes: number;
}

export function isOpen({ opens, closes }: Hours, hour: number): boolean {
  const h = ((hour % 24) + 24) % 24;
  if (closes - opens >= 24) return true;
  return opens < closes ? h >= opens && h < closes : h >= opens || h < closes;
}

/** `8.5` -> `08:30` */
export function clock(hour: number): string {
  const h = ((hour % 24) + 24) % 24, whole = Math.floor(h);
  return `${String(whole).padStart(2, '0')}:${String(Math.round((h - whole) * 60)).padStart(2, '0')}`;
}
