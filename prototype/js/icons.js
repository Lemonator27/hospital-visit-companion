'use strict';
/* One consistent line-icon set (24px grid), so signage looks the same on
   every platform instead of depending on each device's emoji font. */

const ICONS = {
  cross: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" fill="currentColor"/>',
  clipboard: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 5V3h6v2v2H9zM9 12h6M9 16h4"/>',
  pen: '<path d="M4 20l1-4L16 5a2.1 2.1 0 013 3L8 19zM14 7l3 3M13 20h7"/>',
  hourglass: '<path d="M6 3h12M6 21h12M7.5 3v3c0 3 4.500 4 4.500 6s-4.500 3-4.500 6v3M16.500 3v3c0 3-4.500 4-4.500 6s4.500 3 4.500 6v3"/>',
  stethoscope: '<path d="M6 3H4.500v5.500a4.500 4.500 0 009 0V3H12M9 13v2.500a5 5 0 0010 0V14"/><circle cx="19" cy="11.500" r="2.500"/>',
  vial: '<path d="M7.500 3h9M9 3v14a3 3 0 006 0V3M9 11h6"/>',
  receipt: '<path d="M6 3h12v18l-2-1.500-2 1.500-2-1.500-2 1.500-2-1.500L6 21zM9 8h6M9 12h6M9 16h3"/>',
  pill: '<rect x="2.500" y="8.500" width="19" height="7" rx="3.500" transform="rotate(-45 12 12)"/><path d="M9.500 9.500l5 5"/>',
  check: '<path d="M4.500 12.500l5 5 10-11"/>',
  pin: '<path d="M12 21s-7-6-7-11.500a7 7 0 0114 0C19 15 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  wheelchair: '<circle cx="11" cy="4" r="1.600"/><path d="M10.500 7.500V14H16l2.500 5.500H21M10.500 10.500H15M7.500 11.500a5.500 5.500 0 106.800 7"/>',
  arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
  back: '<path d="M20 12H5M11 6l-6 6 6 6"/>',
  route: '<circle cx="6" cy="18.500" r="2.500"/><circle cx="18" cy="5.500" r="2.500"/><path d="M8.500 18.500H16a3.250 3.250 0 000-6.500H8a3.250 3.250 0 010-6.500h7.500"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>',
  talk: '<path d="M4 4h16v12H11l-5 4v-4H4zM8 8.500h8M8 12h5"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.500 9.500a2.500 2.500 0 113.500 2.300c-.700.300-1 .9-1 1.700v.300M12 17v.100"/>',
  person: '<circle cx="12" cy="7.500" r="4"/><path d="M4.500 21c0-4.500 3.400-7 7.500-7s7.500 2.500 7.500 7"/>',
  tv: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  volume: '<path d="M4 9v6h4l5 4V5L8 9zM16.500 9a4.500 4.500 0 010 6M19 6.500a8 8 0 010 11"/>',
  bell: '<path d="M6 16v-6a6 6 0 0112 0v6l2 2H4zM10 21h4"/>',
  qr: '<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2v2M14 19v1h2M18 18h2v2h-2z"/>',
  idcard: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.500" cy="10.500" r="2"/><path d="M5.500 16c.500-1.700 1.600-2.500 3-2.500s2.500.800 3 2.500M14 10h4M14 14h4"/>',
  passport: '<rect x="5" y="3" width="14" height="18" rx="2"/><circle cx="12" cy="10" r="3.500"/><path d="M8.500 10h7M9 17h6"/>',
  letter: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M4 7l8 6 8-6"/>',
  cash: '<rect x="2.500" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M6 12h.100M18 12h.100"/>',
  card: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h4"/>',
  printer: '<path d="M7 8V3h10v5M7 17H4V8h16v9h-3M7 14h10v7H7z"/>',
  calendar: '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M4 10h16M8 3v4M16 3v4"/>',
  alert: '<path d="M12 3.500l9.500 17h-19zM12 10v4.500M12 17.500v.100"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18z"/>',
  kiosk: '<rect x="5" y="3" width="14" height="13" rx="2"/><path d="M12 16v5M8 21h8M9 12h6"/>',
  doc: '<path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  star: '<path d="M12 3l2.700 5.700 6.300.800-4.600 4.300 1.200 6.200-5.600-3.100L6.400 20l1.200-6.200L3 9.500l6.300-.800z"/>',
  play: '<path d="M7 4.500l12 7.500-12 7.500z" fill="currentColor"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="1.500" fill="currentColor"/>',
  ear: '<path d="M7 9a5.500 5.500 0 0111 0c0 3.500-3.500 4-3.500 7.500a3.500 3.500 0 01-7 .500M10 9.500a2.500 2.500 0 015 0c0 1.800-2 2-2 3.500"/>',
  eye: '<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  toilet: '<circle cx="7" cy="4.500" r="1.800"/><circle cx="17" cy="4.500" r="1.800"/><path d="M4.500 14V8.500h5V14M6 14v6M8 14v6M17 8l-3 8h6zM16 16v4M18 16v4M12 3v18"/>',
  vibrate: '<rect x="8" y="4" width="8" height="16" rx="2"/><path d="M4.500 8v8M2 10.500v3M19.500 8v8M22 10.500v3"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11a6.500 6.500 0 0013 0M12 17.500V21M8.500 21h7"/>',
  reset: '<path d="M4 12a8 8 0 108-8 8.500 8.500 0 00-6 2.600L4 9M4 4v5h5"/>',
};

function icon(name, cls) {
  return `<svg class="ico${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICONS[name] || ''}</svg>`;
}

/* Fill the static <span data-icon="…"> placeholders in index.html. */
function hydrateIcons(root) {
  (root || document).querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
}
