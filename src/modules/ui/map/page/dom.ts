export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  e.append(...children);
  return e;
}

/** `850 m`, `4,2 km`. */
export function distance(metres: number, language: string): string {
  if (metres < 995) return `${Math.round(metres / 10) * 10} m`;
  return `${(metres / 1000).toLocaleString(language, { maximumFractionDigits: metres < 9950 ? 1 : 0 })} km`;
}
