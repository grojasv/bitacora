/* Sello: Bitácora's mascot, a wooden rubber stamp with a face, drawn as inline SVG.
 * Browser: <script src="mascot.js"></script> then Mascot.svg('cheer').
 * Node:    const Mascot = require('./mascot.js')   (scripts/make-icons.mjs, scripts/og.mjs).
 * No external assets and no text. The app animates the parts by class:
 *   .mascot-body (bob), .mascot-eyes (blink), .mascot-pupils (look), .mascot-mouth (talk),
 *   .mascot-knob (the handle), .mascot-pad (the rubber), .mascot-arm (wave), .mascot-spark (twinkle), .mascot-mark (the ink it leaves).
 * The global is always `Mascot`, whatever the mascot is called, so the app code never changes with it. */
(function (root) {
  'use strict';

  const NAME = 'Sello';
  const C = {
    ink: '#2b2118',
    wood: '#e2a45c',
    woodShade: '#c98643',
    woodHi: '#f5cf96',
    knob: '#b5672f',
    knobHi: '#dc9550',
    brass: '#d9a646',
    brassHi: '#f6dc8e',
    pad: '#7a2e1d',
    padInk: '#a83a26',
    spark: '#e9b949',
    cheek: '#e8795f',
    mouth: '#5a1a12',
    tongue: '#ef8a76',
    white: '#fffaf0',
  };
  const POSES = ['idle', 'cheer', 'think', 'oops'];
  const SW = 4; // outline width

  function star(cx, cy, r, cls = 'mascot-spark') {
    const p = [];
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 - Math.PI / 2, rr = i % 2 ? r * 0.42 : r;
      p.push(`${(cx + rr * Math.cos(a)).toFixed(1)},${(cy + rr * Math.sin(a)).toFixed(1)}`);
    }
    return `<polygon class="${cls}" points="${p.join(' ')}" fill="${C.spark}" stroke="${C.ink}" stroke-width="2.5" stroke-linejoin="round"/>`;
  }

  // An arm is a curved line from the shoulder that ends in a round mitten.
  function arm(side, d, hand) {
    return `<g class="mascot-arm mascot-arm-${side}">
      <path d="${d}" fill="none" stroke="${C.ink}" stroke-width="6" stroke-linecap="round"/>
      <circle cx="${hand[0]}" cy="${hand[1]}" r="8.5" fill="${C.white}" stroke="${C.ink}" stroke-width="3.5"/></g>`;
  }
  function arms(pose) {
    if (pose === 'cheer') return arm('l', 'M40,142 Q22,126 20,100', [20, 98]) + arm('r', 'M160,142 Q178,126 180,100', [180, 98]);
    if (pose === 'think') return arm('l', 'M40,148 Q22,162 28,176', [29, 177]) + arm('r', 'M160,146 Q184,144 172,122', [171, 120]);
    if (pose === 'oops') return arm('l', 'M40,140 Q20,132 16,112', [16, 110]) + arm('r', 'M160,140 Q180,132 184,112', [184, 110]);
    return arm('l', 'M40,148 Q24,160 20,172', [19, 174]) + arm('r', 'M160,148 Q176,160 180,172', [181, 174]);
  }

  function eyes(pose) {
    if (pose === 'cheer') { // happy closed eyes: ^ ^
      return `<g class="mascot-eyes"><path d="M66,134 Q78,118 90,134 M110,134 Q122,118 134,134" fill="none" stroke="${C.ink}" stroke-width="5" stroke-linecap="round"/></g>`;
    }
    const look = pose === 'think' ? 'translate(3,-4)' : pose === 'oops' ? 'translate(0,1)' : '';
    const brows = pose === 'oops' ? `<path d="M64,110 Q74,104 86,110 M114,110 Q126,104 136,110" fill="none" stroke="${C.ink}" stroke-width="3.5" stroke-linecap="round"/>`
      : pose === 'think' ? `<path d="M66,112 L86,110 M114,108 Q126,102 136,110" fill="none" stroke="${C.ink}" stroke-width="3.5" stroke-linecap="round"/>` : '';
    return `${brows}<g class="mascot-eyes">
      <ellipse cx="78" cy="130" rx="13" ry="15" fill="${C.white}" stroke="${C.ink}" stroke-width="${SW}"/>
      <ellipse cx="122" cy="130" rx="13" ry="15" fill="${C.white}" stroke="${C.ink}" stroke-width="${SW}"/>
      <g class="mascot-pupils" transform="${look}">
        <circle cx="80" cy="133" r="7.5" fill="${C.ink}"/><circle cx="124" cy="133" r="7.5" fill="${C.ink}"/>
        <circle cx="83" cy="129" r="2.8" fill="${C.white}"/><circle cx="127" cy="129" r="2.8" fill="${C.white}"/>
      </g></g>`;
  }

  function mouth(pose) {
    if (pose === 'cheer') {
      return `<g class="mascot-mouth"><path d="M84,146 Q100,170 116,146 Z" fill="${C.mouth}" stroke="${C.ink}" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M92,157 Q100,151 108,157 Q100,164 92,157 Z" fill="${C.tongue}"/></g>`;
    }
    if (pose === 'oops') return `<g class="mascot-mouth"><ellipse cx="100" cy="154" rx="6" ry="7" fill="${C.mouth}" stroke="${C.ink}" stroke-width="3.5"/></g>`;
    if (pose === 'think') return `<g class="mascot-mouth"><path d="M90,154 Q98,150 104,154 T114,152" fill="none" stroke="${C.ink}" stroke-width="3.5" stroke-linecap="round"/></g>`;
    return `<g class="mascot-mouth"><path d="M88,148 Q100,164 112,148 Q100,152 88,148 Z" fill="${C.mouth}" stroke="${C.ink}" stroke-width="3.5" stroke-linejoin="round"/></g>`;
  }

  function extras(pose) {
    if (pose === 'cheer') return star(24, 62, 11) + star(178, 56, 9) + star(186, 150, 7);
    if (pose === 'think') return `<g class="mascot-dots" fill="${C.ink}"><circle cx="164" cy="74" r="3.5"/><circle cx="174" cy="58" r="5"/><circle cx="186" cy="40" r="7"/></g>`;
    return '';
  }

  // The whole stamp: a round knob, a turned neck, the block with the face, a brass band and the rubber pad.
  // withArms is off for the head (icons, toasts).
  function stamp(pose, withArms) {
    const cheer = pose === 'cheer', oops = pose === 'oops';
    // Cheering, Sello jumps and leaves its mark on the page; after a slip, a blot of ink.
    const lift = cheer && withArms ? 'translate(0,-12)' : '';
    const ground = cheer && withArms
      ? `<g class="mascot-mark" fill="none" stroke="${C.padInk}" stroke-linecap="round"><ellipse cx="100" cy="207" rx="62" ry="8" stroke-width="4" stroke-dasharray="14 5"/><ellipse cx="100" cy="207" rx="44" ry="4.5" stroke-width="2.5"/></g>`
      : `<ellipse class="mascot-shadow" cx="100" cy="208" rx="66" ry="6" fill="${C.ink}" opacity="0.16"/>`;
    const blot = oops ? `<path class="mascot-drop" d="M150,204 q10,-6 20,0 q8,6 -2,9 q-14,3 -22,-2 q-4,-4 4,-7 Z" fill="${C.padInk}" stroke="${C.ink}" stroke-width="2.5" stroke-linejoin="round"/>` : '';
    return `${ground}
    <g class="mascot-body" transform="${lift}">
      ${withArms ? arms(pose) : ''}
      <path d="M86,60 Q94,80 76,100 L124,100 Q106,80 114,60 Z" fill="${C.knob}" stroke="${C.ink}" stroke-width="${SW}" stroke-linejoin="round"/>
      <g class="mascot-knob">
        <circle cx="100" cy="44" r="27" fill="${C.knob}" stroke="${C.ink}" stroke-width="${SW}"/>
        <path d="M84,36 A19,19 0 0 1 98,25" fill="none" stroke="${C.knobHi}" stroke-width="6" stroke-linecap="round"/>
      </g>
      <rect x="40" y="96" width="120" height="90" rx="26" fill="${C.wood}" stroke="${C.ink}" stroke-width="${SW}"/>
      <path d="M146,112 Q154,140 148,172" fill="none" stroke="${C.woodShade}" stroke-width="8" stroke-linecap="round"/>
      <path d="M54,124 Q54,110 66,106" fill="none" stroke="${C.woodHi}" stroke-width="7" stroke-linecap="round"/>
      <rect x="33" y="170" width="134" height="16" rx="6" fill="${C.brass}" stroke="${C.ink}" stroke-width="${SW}"/>
      <path d="M44,176 H78" stroke="${C.brassHi}" stroke-width="4" stroke-linecap="round"/>
      <g class="mascot-pad">
        <rect x="29" y="186" width="142" height="18" rx="7" fill="${C.pad}" stroke="${C.ink}" stroke-width="${SW}"/>
        <path d="M42,196 H92" stroke="${C.padInk}" stroke-width="4" stroke-linecap="round"/>
      </g>
      <ellipse cx="60" cy="150" rx="9" ry="5.5" fill="${C.cheek}" opacity="0.8"/>
      <ellipse cx="140" cy="150" rx="9" ry="5.5" fill="${C.cheek}" opacity="0.8"/>
      ${eyes(pose)}
      ${mouth(pose)}
    </g>
    ${blot}
    ${withArms ? extras(pose) : ''}`;
  }

  const check = (pose) => (POSES.includes(pose) ? pose : 'idle');
  const size = (s, ratio) => (s ? ` width="${s}" height="${Math.round(s * ratio)}"` : '');

  const Mascot = {
    NAME,
    POSES,
    COLORS: C,
    /** The whole mascot, 200 × 220. */
    svg(pose = 'idle', opts = {}) {
      pose = check(pose);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 220"${size(opts.size, 1.1)} class="mascot-svg pose-${pose}" role="img" aria-label="${NAME}">${stamp(pose, true)}</svg>`;
    },
    /** The stamp without arms, on a square viewBox (favicon, app icons, toasts). */
    head(pose = 'idle', opts = {}) {
      pose = check(pose);
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 12 200 200"${size(opts.size, 1)} class="mascot-svg mascot-head pose-${pose}" role="img" aria-label="${NAME}">${stamp(pose, false)}</svg>`;
    },
  };

  if (typeof module === 'object' && module.exports) module.exports = Mascot;
  else root.Mascot = Mascot;
})(typeof self !== 'undefined' ? self : this);
