/** Signs on the buttons: 24 x 24, lines in the colour of the text. */
export const ICONS = {
  jump: '<path d="M12 20V7M6.500 12 12 6.500l5.500 5.500"/><path d="M6 3.500h12"/>',
  run: '<circle cx="15" cy="4.300" r="1.900"/><path d="M13.500 8.300 9 9.500 7 13M13.500 8.300l-2.300 5.400 3.800 2.800-1 5M13.500 8.300l2.500 3.200 3.500.300M10.800 14.500 9 18l-4.500.500"/>',
  crouch: '<circle cx="14.500" cy="7" r="1.900"/><path d="M13 10.500 9 13l1.500 3.500L7 20M13 10.500l1.500 4 4 .500M10.500 16.500l5 .500V20"/>',
  fist: '<path d="M6 11V8.500a1.600 1.600 0 0 1 3.200 0M9.200 9.500V7.300a1.600 1.600 0 0 1 3.200 0v2M12.400 9V7.600a1.600 1.600 0 0 1 3.200 0v2M15.600 9.700V8.900a1.500 1.500 0 0 1 3 0v5.600c0 3-2.200 5-5.600 5h-1.500C8 19.500 6 17.500 6 14.500V11h5.500a1.700 1.700 0 0 1 0 3.400H9"/>',
  target: '<circle cx="12" cy="12" r="7"/><path d="M12 2.500v5M12 16.500v5M2.500 12h5M16.500 12h5"/>',
  scope: '<circle cx="12" cy="12" r="8.500"/><path d="M12 3.500V9M12 15v5.500M3.500 12H9M15 12h5.500"/><circle cx="12" cy="12" r=".8" fill="currentColor"/>',
  reload: '<path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9M19.500 4.500V9H15"/>',
  holster: '<path d="M4 7h12l4 3v2h-9v2.500a2.500 2.500 0 0 1-2.500 2.500H8V12H4z"/>',
  car: '<path d="M4 16.500v-4l2-5.500h12l2 5.500v4zM4 12.500h16M6 16.500V19M18 16.500V19M7.300 14.500h1.200M15.500 14.500h1.200"/>',
  exit: '<path d="M13 4H5.500v16H13M10 12h10.500M16.500 8l4 4-4 4"/>',
  view: '<path d="M4 8.500h3L8.700 6h6.600L17 8.500h3V18.500H4z"/><circle cx="12" cy="13" r="3.100"/>',
  gas: '<path d="M8.500 3.500h7l1.500 14H7zM6 20.500h12M10 7.500h4M9.700 11h4.600M9.400 14.500h5.200"/>',
  brake: '<path d="M5 6.500h14l-1 8H6zM12 14.500v6M8.500 9.200h7M8.300 11.800h7.400"/>',
  handbrake: '<circle cx="12" cy="12" r="6"/><path d="M12 8.800v3.800M12 14.900v.1M4.300 6.500a9.800 9.800 0 0 0 0 11M19.700 6.500a9.800 9.800 0 0 1 0 11"/>',
  anchor: '<circle cx="12" cy="5" r="2.200"/><path d="M12 7.200V20.500M8 10.500h8M4.500 13.500c.500 4 3.500 7 7.500 7s7-3 7.500-7"/>',
  horn: '<path d="M4 10v4h3.500l6 4.500V5.500l-6 4.500zM16.500 9.500a3.600 3.600 0 0 1 0 5M18.800 7a7 7 0 0 1 0 10"/>',
  siren: '<path d="M7 17v-4a5 5 0 0 1 10 0v4M5 17h14v3H5zM12 2.500v2.500M4.500 6l1.700 1.700M19.500 6l-1.700 1.700"/>',
  up: '<path d="M12 20V5M5.500 11.500 12 5l6.500 6.500"/>',
  down: '<path d="M12 4v15M5.500 12.500 12 19l6.500-6.500"/>',
  left: '<path d="M20 12H5M11.500 5.500 5 12l6.500 6.500"/>',
  right: '<path d="M4 12h15M12.500 5.500 19 12l-6.500 6.500"/>',
  parachute: '<path d="M3.500 11a8.500 8.500 0 0 1 17 0zM3.500 11 12 19.500 20.500 11M9 11l3 8.500L15 11"/>',
  wheels: '<circle cx="7.500" cy="17" r="3"/><circle cx="16.500" cy="17" r="3"/><path d="M12 3v7M7.500 14v-4h9v4"/>',
  flaps: '<path d="M3 9.500c5-3 9-3 12-1l-1 3H4zM15.500 12l5.500 6"/>',
  radio: '<path d="M4 9.500h16v10H4zM7 9.500 17 4"/><circle cx="9" cy="14.500" r="2.300"/><path d="M14.500 13h3M14.500 16h3"/>',
  pause: '<path d="M8.500 5v14M15.500 5v14"/>',
  phone: '<rect x="7" y="2.500" width="10" height="19" rx="2.200"/><path d="M10.800 18.500h2.400"/>',
  bag: '<path d="M6 9.500a6 6 0 0 1 12 0V20.500H6zM9.500 6V4.500a2.500 2.500 0 0 1 5 0V6M9 13.500h6v3.500H9z"/>',
  photo: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="12" r="3.200"/>',
} as const;

export function icon(name: keyof typeof ICONS): SVGSVGElement {
  const box = document.createElement('template');
  box.innerHTML = `<svg class="tc-icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  return box.content.firstElementChild as SVGSVGElement;
}
