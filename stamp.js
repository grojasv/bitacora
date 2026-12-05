/* Bitácora: the ink. Passport stamps and the small line icons, as inline SVG with no DOM. UMD: the browser gets
 * `Stamp`, Node requires it (scripts/test.mjs).
 *   Stamp.svg({ id, place, date, label, icon })   a worn rubber stamp; its shape, ink and tilt come from the id
 *   Stamp.icon('train')                           a 24 × 24 line icon in the current text colour
 * Stamps and icons take their colour from CSS (`currentColor`; a stamp also gets a class ink-0 … ink-5), so they
 * follow the light and dark themes. */
(function (root) {
  'use strict';

  const ICONS = {
    flight: 'M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z',
    train: 'M7 3h10a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z M4 11h16 M9 21.5 7.5 18 M15 21.5l1.5-3.5 M8.5 14.5h.01 M15.5 14.5h.01',
    bus: 'M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M3 11h18 M7 18v2.5 M17 18v2.5 M7 14.5h.01 M17 14.5h.01',
    ferry: 'M3.5 15.5 5 20h14l1.5-4.5L12 12z M6 14V9h12v5 M9 9V5h6v4 M12 12v8',
    car: 'M5 11l1.5-4.5A2 2 0 0 1 8.4 5h7.2a2 2 0 0 1 1.9 1.5L19 11 M5 11h14a2 2 0 0 1 2 2v3a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-3a2 2 0 0 1 2-2z M6 17v2 M18 17v2 M7 14h.01 M17 14h.01',
    stay: 'M3 19V5 M3 15h18v4 M21 15v-2a3 3 0 0 0-3-3h-7v5 M7 12a1.6 1.6 0 1 0 0-3.2A1.6 1.6 0 0 0 7 12z',
    home: 'M3 11.5 12 4l9 7.5 M5.5 10v10h13V10 M10 20v-6h4v6',
    book: 'M5 4h13a1 1 0 0 1 1 1v15H6.5A1.5 1.5 0 0 1 5 18.5z M5 18.5A1.5 1.5 0 0 1 6.5 17H19 M9 8h6',
    stamp: 'M9.5 3h5a1 1 0 0 1 1 1v2.5L14 12h4a2 2 0 0 1 2 2v3H4v-3a2 2 0 0 1 2-2h4L8.5 6.500V4a1 1 0 0 1 1-1z M4 21h16',
    phone: 'M5 4h4l2 5-2.5 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2z',
    mail: 'M3 6h18v12H3z M3 7l9 6 9-6',
    pin: 'M12 21s-6-5.500-6-10a6 6 0 1 1 12 0c0 4.500-6 10-6 10z M12 13a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    copy: 'M9 9h11v11H9z M5 15H4V4h11v1',
    share: 'M12 15V3 M8 7l4-4 4 4 M5 12v8h14v-8',
    plus: 'M12 5v14 M5 12h14',
    note: 'M4 20l1-4L16.500 4.500a2 2 0 0 1 3 3L8 19z M14 7l3 3',
    camera: 'M4 7h3l2-2.500h6L17 7h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1z M12 16a3.200 3.200 0 1 0 0-6.400 3.200 3.200 0 0 0 0 6.400z',
    trash: 'M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 11v5 M14 11v5',
    file: 'M6 3h8l4 4v14H6z M14 3v4h4 M9 13h6 M9 17h6',
    link: 'M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1 M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1',
    clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2',
  };
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function icon(name, size = 24) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" class="ico" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[name] || ICONS.stamp}"/></svg>`;
  }

  // A small, steady number from a text: the same id always gives the same stamp.
  function hash(s) {
    let h = 2166136261;
    for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  const INKS = 6, SHAPES = ['round', 'oval', 'box', 'seal'];
  let uid = 0; // filter and path ids must be unique when many stamps share a page

  // Text that never leaves its room: long text is squeezed into `room` px (about 0.62 em per typewriter letter).
  function fit(text, size, room) {
    return text.length * size * 0.62 > room ? ` textLength="${room}" lengthAdjust="spacingAndGlyphs"` : '';
  }

  function svg({ id = '', place = '', date = '', label = '', icon: ico = 'stamp' } = {}) {
    const h = hash(id || place + date), n = uid++;
    const shape = SHAPES[h % SHAPES.length], ink = (h >>> 3) % INKS, tilt = ((h >>> 7) % 21) - 10;
    const top = esc(place.toUpperCase().slice(0, 22)), mid = esc(date.toUpperCase()), low = esc(label.toUpperCase().slice(0, 18));
    const glyph = (x, y, s) => `<g transform="translate(${x - s / 2} ${y - s / 2}) scale(${s / 24})" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${ICONS[ico] || ICONS.stamp}"/></g>`;
    const T = 'font-family="\'American Typewriter\',\'Courier New\',Courier,monospace" font-weight="700" fill="currentColor" stroke="none" text-anchor="middle"';
    let art;
    if (shape === 'round' || shape === 'seal') {
      // Place on the upper arc, label on the lower one, the date across the middle.
      const outer = shape === 'seal'
        ? '<circle cx="100" cy="100" r="88" stroke-width="5" stroke-dasharray="2.500 5.500" stroke-linecap="round"/><circle cx="100" cy="100" r="80" stroke-width="2.500"/>'
        : '<circle cx="100" cy="100" r="88" stroke-width="5"/><circle cx="100" cy="100" r="78" stroke-width="1.800"/>';
      art = `${outer}<circle cx="100" cy="100" r="46" stroke-width="1.800"/>
        <path id="sa${n}" d="M38,100 A62,62 0 0 1 162,100" stroke="none"/><path id="sb${n}" d="M32,100 A68,68 0 0 0 168,100" stroke="none"/>
        <text ${T} font-size="19" letter-spacing="1"><textPath href="#sa${n}" startOffset="50%"${fit(top, 19, 180)}>${top}</textPath></text>
        <text ${T} font-size="13" letter-spacing="2"><textPath href="#sb${n}" startOffset="50%"${fit(low, 15, 190)}>${low}</textPath></text>
        ${glyph(100, 80, 26)}
        <text ${T} x="100" y="116" font-size="14"${fit(mid, 14, 80)}>${mid}</text>`;
    } else {
      const frame = shape === 'oval'
        ? '<ellipse cx="100" cy="100" rx="92" ry="62" stroke-width="5"/><ellipse cx="100" cy="100" rx="83" ry="53" stroke-width="1.800"/>'
        : '<rect x="10" y="40" width="180" height="120" rx="10" stroke-width="5"/><rect x="19" y="49" width="162" height="102" rx="5" stroke-width="1.800" stroke-dasharray="6 4"/>';
      const room = shape === 'oval' ? 126 : 150;
      art = `${frame}
        <text ${T} x="100" y="86" font-size="20" letter-spacing="1"${fit(top, 20.500, room)}>${top}</text>
        <path d="M${100 - room / 2},94 H${100 + room / 2}" stroke-width="1.800"/>
        ${glyph(100 - room / 2 + 12, 110, 20)}
        <text ${T} x="${100 + 12}" y="115" font-size="15"${fit(mid, 15, room - 34)}>${mid}</text>
        <path d="M${100 - room / 2},124 H${100 + room / 2}" stroke-width="1.800"/>
        <text ${T} x="100" y="140" font-size="12" letter-spacing="2"${fit(low, 14, room - 16)}>${low}</text>`;
    }
    // The worn look: a noise mask eats specks out of the ink, a different pattern for each stamp.
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" class="stamp-svg ink-${ink}" style="--tilt:${tilt}deg" role="img" aria-label="${top} ${mid}">
      <filter id="sw${n}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" seed="${h % 97}" result="n"/>
        <feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -2.300 0 0 0 2.150" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>
      <g filter="url(#sw${n})" fill="none" stroke="currentColor">${art}</g></svg>`;
  }

  const Stamp = { svg, icon, hash, ICONS, INKS, SHAPES };
  if (typeof module === 'object' && module.exports) module.exports = Stamp;
  else root.Stamp = Stamp;
})(typeof self !== 'undefined' ? self : this);
