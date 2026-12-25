/** Signs of the apps and small signs inside them: 24 x 24, lines in the colour of the text. */
export const ICONS = {
  camera: '<path d="M3.500 8h4L9 5.500h6L16.500 8h4v11.500h-17z"/><circle cx="12" cy="13.500" r="3.600"/>',
  gallery: '<rect x="3.500" y="4.500" width="17" height="15" rx="2"/><path d="M4 16l4.500-4.500 4 4 3-3L20 17"/><circle cx="15.500" cy="9" r="1.400"/>',
  messages: '<path d="M4 5h16v11.500h-8L7.500 20v-3.500H4z"/><path d="M8 9.300h8M8 12.500h5"/>',
  taxi: '<path d="M4 17v-4l1.800-4.500h12.400L20 13v4zM4 13h16M6 17v2.200M18 17v2.200M9.500 8.500v-3h5v3M7.300 15h1.200M15.500 15h1.200"/>',
  transit: '<path d="M4 13.500h16l-2.500 5.500h-11zM6.500 13.500V9.500h11v4M9.500 9.500V6h3v3.500M3 21.500c1.500-1.200 3-1.200 4.500 0 1.500-1.200 3-1.200 4.500 0 1.500-1.200 3-1.200 4.500 0 1.500-1.200 3-1.200 4.500 0"/>',
  music: '<path d="M9 17.500V6l10-2v11.500"/><circle cx="6.700" cy="17.500" r="2.300"/><circle cx="16.700" cy="15.500" r="2.300"/>',
  bank: '<path d="M3.500 9.500 12 4.500l8.500 5zM5.500 9.500V17M10 9.500V17M14 9.500V17M18.500 9.500V17M3.500 19.500h17"/>',
  weather: '<circle cx="8.500" cy="8.500" r="3"/><path d="M8.500 2.500v1M2.500 8.500h1M4.300 4.300l.700.700M12.700 4.300l-.700.700"/><path d="M8 19.500h9a3.500 3.500 0 0 0 .300-7 5 5 0 0 0-9.500 1.200A3 3 0 0 0 8 19.500z"/>',
  notes: '<path d="M6 3.500h9l4 4v13H6zM15 3.500v4h4M9 11.500h7M9 14.500h7M9 17.500h4"/>',
  contacts: '<circle cx="12" cy="8.500" r="3.700"/><path d="M4.500 20c.500-4 3.500-6 7.500-6s7 2 7.500 6"/>',
  settings: '<path d="M4 7.500h9M17.500 7.500H20M4 16.500h2.500M11 16.500h9"/><circle cx="15.200" cy="7.500" r="2.300"/><circle cx="8.700" cy="16.500" r="2.300"/>',
  gull: '<path d="M2.500 9c3.500-2 6.500-1 9.500 3.500C15 8 18 7 21.500 9M12 12.500c.300 2-.800 3.500-2.500 4.500"/><circle cx="17" cy="17.500" r="2.500"/>',
  back: '<path d="M14.500 5 8 12l6.500 7"/>', next: '<path d="M9.500 5l6.500 7-6.500 7"/>', prev: '<path d="M18 6v12l-9-6zM6 6v12"/>', skip: '<path d="M6 6v12l9-6zM18 6v12"/>', power: '<path d="M12 3.500V12M7 6.500a7.500 7.500 0 1 0 10 0"/>',
  pin: '<path d="M12 21c-4.500-5-6.500-8-6.500-11a6.500 6.500 0 0 1 13 0c0 3-2 6-6.500 11z"/><circle cx="12" cy="10" r="2.300"/>', share: '<path d="M12 15V4M8 7.500 12 3.500l4 4M6 12v7.500h12V12"/>', save: '<path d="M12 4v11M7.500 11 12 15.500 16.500 11M5 20h14"/>', bin: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l1 13h8l1-13"/>',
  map: '<path d="M9 4.500 3.500 6.500v13L9 17.500l6 2 5.500-2v-13L15 6.500zM9 4.500v13M15 6.500v13"/>', tour: '<circle cx="12" cy="12" r="8.500"/><path d="m15.500 8.500-2.300 4.700-4.700 2.300 2.300-4.700z"/>',
  clear: '<circle cx="12" cy="12" r="4.200"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M5.300 18.700 7 17M17 7l1.700-1.700"/>', cloud: '<path d="M7 18.500h10a4 4 0 0 0 .500-8 6 6 0 0 0-11.300 1.500A3.300 3.300 0 0 0 7 18.500z"/>',
  rain: '<path d="M7 14.500h10a4 4 0 0 0 .500-8A6 6 0 0 0 6.200 8 3.300 3.300 0 0 0 7 14.500zM8.500 17.500l-1 3M12.500 17.500l-1 3M16.500 17.500l-1 3"/>', snow: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500"/>',
  fog: '<path d="M4 8h13M7 12h13M4 16h11M18 16h2"/>', wind: '<path d="M3 9.500h11a2.800 2.800 0 1 0-2.500-4M3 14h15a2.800 2.800 0 1 1-2.500 4M3 18h7"/>', storm: '<path d="M7 13.500h10a4 4 0 0 0 .500-8A6 6 0 0 0 6.200 7 3.300 3.300 0 0 0 7 13.500zM13 11l-3 5h4l-3 5"/>',
} as const;

export type IconName = keyof typeof ICONS;

export function svg(body: string): SVGSVGElement {
  const box = document.createElement('template');
  box.innerHTML = `<svg class="pn-icon" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  return box.content.firstElementChild as SVGSVGElement;
}

export const icon = (name: IconName): SVGSVGElement => svg(ICONS[name]);
