// Carte napoletane disegnate in SVG: semi, disposizione dei semi da 1 a 7, figure (Fante, Cavallo, Re) e dorso.
// Crea uno "sprite" di simboli una volta sola; ogni carta poi è un <use href="#c-N">.
(function () {
  const INK = '#2a211b';
  const SUIT = [
    { name: 'denari', ink: '#8a5a0c', cloth: '#d49a16', trim: '#b8232f' },
    { name: 'coppe', ink: '#9e1f2b', cloth: '#b8323c', trim: '#e3b33a' },
    { name: 'spade', ink: '#1f4690', cloth: '#2f5fb0', trim: '#e3b33a' },
    { name: 'bastoni', ink: '#2f6a2a', cloth: '#3f7d3a', trim: '#b8232f' },
  ];
  const SKIN = '#f0c9a2', HAIR = '#4a2f1f';

  // simbolo del seme, centrato in 0,0, circa 28x28
  function pip(s) {
    if (s === 0) return `<g>
      <circle r="12.5" fill="#e3ab22" stroke="#7a4d0a" stroke-width="1.4"/>
      <circle r="8.6" fill="none" stroke="#7a4d0a" stroke-width="1"/>
      ${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<ellipse rx="1.7" ry="4" transform="rotate(${a}) translate(0 -4.6)" fill="#b8232f" opacity=".9"/>`).join('')}
      <circle r="2.1" fill="#7a4d0a"/></g>`;
    if (s === 1) return `<g>
      <path d="M-11 -12h22c0 10-5 15-11 15S-11-2-11-12z" fill="#e3ab22" stroke="#7a4d0a" stroke-width="1.3"/>
      <path d="M-11 -12h22l-.6 3.4H-10.4z" fill="#b8232f"/>
      <path d="M-1.8 3h3.6v6h-3.6z" fill="#e3ab22" stroke="#7a4d0a" stroke-width="1"/>
      <circle cy="6" r="2.4" fill="#b8232f" stroke="#7a4d0a" stroke-width=".8"/>
      <path d="M-8 13.5c2-4 14-4 16 0z" fill="#e3ab22" stroke="#7a4d0a" stroke-width="1.2"/></g>`;
    if (s === 2) return `<g>
      <path d="M-1.6 8C-3-1-.8-9 5-14.5 3.2-7 2.6 1 2.4 8z" fill="#5b8ee0" stroke="#173a73" stroke-width="1.2" stroke-linejoin="round"/>
      <path d="M.6 6 3.8-11" stroke="#dbe7fb" stroke-width=".9" opacity=".8"/>
      <path d="M-8 8.5q8.4-3 16.4 0v2.6q-8-3-16.4 0z" fill="#e3ab22" stroke="#7a4d0a" stroke-width=".9"/>
      <rect x="-1.5" y="10.6" width="3" height="4.4" fill="#6b3f1d"/>
      <circle cy="15.6" r="1.9" fill="#e3ab22" stroke="#7a4d0a" stroke-width=".8"/></g>`;
    return `<g>
      <path d="M-3.4 14 -2.2-8.5Q0-15 2.6-8.8L4.2 14z" fill="#6fa14d" stroke="#2b5323" stroke-width="1.3" stroke-linejoin="round"/>
      <ellipse cx="-1.4" cy="-5" rx="1.5" ry="1.1" fill="#2b5323"/>
      <ellipse cx="2" cy="0.5" rx="1.5" ry="1.1" fill="#2b5323"/>
      <ellipse cx="-1" cy="5.5" rx="1.5" ry="1.1" fill="#2b5323"/>
      <path d="M-3.2 9.6h7.2v2.2h-7.2z" fill="#b8232f"/>
      <path d="M2.2-9.5q4-2 5.5-5.5" stroke="#2b5323" stroke-width="1.2" fill="none"/>
      <path d="M7.7-15q-2.6.3-3 2.4 2.5-.1 3-2.4z" fill="#6fa14d" stroke="#2b5323" stroke-width=".7"/></g>`;
  }

  // disposizione dei semi da 1 a 7 [x, y, scala]
  const LAYOUT = {
    1: [[52, 86, 2.2]],
    2: [[52, 54, 1.15], [52, 122, 1.15]],
    3: [[52, 48, 1.05], [52, 88, 1.05], [52, 128, 1.05]],
    4: [[36, 56, 1.05], [68, 56, 1.05], [36, 122, 1.05], [68, 122, 1.05]],
    5: [[36, 52, 1], [68, 52, 1], [52, 88, 1], [36, 124, 1], [68, 124, 1]],
    6: [[36, 50, .98], [68, 50, .98], [36, 88, .98], [68, 88, .98], [36, 126, .98], [68, 126, .98]],
    7: [[36, 48, .95], [68, 48, .95], [52, 68, .95], [36, 90, .95], [68, 90, .95], [36, 128, .95], [68, 128, .95]],
  };

  function pips(v, s) {
    return LAYOUT[v].map(([x, y, k], i) => {
      const tilt = v > 1 && (s === 2 || s === 3) ? (i % 2 ? 14 : -14) : 0;
      return `<g transform="translate(${x} ${y}) rotate(${tilt}) scale(${k})">${pip(s)}</g>`;
    }).join('');
  }

  function hat(cx, cy, col, feather) {
    return `<ellipse cx="${cx}" cy="${cy}" rx="10" ry="4" fill="${col}"/><path d="M${cx - 7} ${cy}q7-9 14 0z" fill="${col}"/>${feather ? `<path d="M${cx + 4} ${cy - 3}q8-8 9-1" stroke="${feather}" stroke-width="2.2" fill="none" stroke-linecap="round"/>` : ''}`;
  }

  function figure(v, s) {
    const c = SUIT[s];
    const sym = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${pip(s)}</g>`;
    if (v === 8) { // Fante
      return `<g>
        <path d="M43 112h5v24h-5zM52 112h5v24h-5z" fill="#3b302a"/>
        <ellipse cx="45" cy="137" rx="5" ry="2.4" fill="#2a211b"/><ellipse cx="55" cy="137" rx="5" ry="2.4" fill="#2a211b"/>
        <path d="M37 72h26l5 44H32z" fill="${c.cloth}" stroke="${INK}" stroke-width=".9"/>
        <path d="M37 72h26l1 8H36z" fill="${c.trim}"/>
        <path d="M34 94h32v4H34z" fill="#3b302a"/>
        <path d="M37 76q-9 12-7 26l4 1q0-12 6-20z" fill="${c.cloth}" stroke="${INK}" stroke-width=".8"/>
        <path d="M63 76q8 3 10 10l-3 3q-4-6-8-6z" fill="${c.cloth}" stroke="${INK}" stroke-width=".8"/>
        <circle cx="32" cy="104" r="3" fill="${SKIN}"/>
        <circle cx="50" cy="60" r="9.5" fill="${SKIN}" stroke="${INK}" stroke-width=".7"/>
        <path d="M41 60q1-10 9-10t9 10q-3-5-9-5t-9 5z" fill="${HAIR}"/>
        ${hat(50, 51, c.cloth, c.trim)}
        <circle cx="47" cy="61" r=".9" fill="${INK}"/><circle cx="53" cy="61" r=".9" fill="${INK}"/>
        ${sym(73, 80, .95)}
      </g>`;
    }
    if (v === 9) { // Cavallo
      return `<g>
        <path d="M24 98q-10 6-7 22l4-1q0-10 5-15z" fill="#5a3a22"/>
        <path d="M30 108h5v30h-5zM40 110h5v28h-5zM58 110h5v28h-5zM67 108h5v30h-5z" fill="#a86c38" stroke="${INK}" stroke-width=".6"/>
        <ellipse cx="50" cy="102" rx="27" ry="14" fill="#c4874a" stroke="${INK}" stroke-width=".9"/>
        <path d="M66 98 73 74l10 3-6 26z" fill="#c4874a" stroke="${INK}" stroke-width=".9"/>
        <path d="M73 70q8-4 14 2l1 8q-6 1-10-1z" fill="#c4874a" stroke="${INK}" stroke-width=".9"/>
        <path d="M72 72q-3 10-7 24" stroke="#5a3a22" stroke-width="4" fill="none" stroke-linecap="round"/>
        <circle cx="83" cy="74" r="1" fill="${INK}"/>
        <path d="M38 90h24v14H38z" fill="${c.cloth}" stroke="${INK}" stroke-width=".7"/>
        <path d="M38 101h24v3H38z" fill="${c.trim}"/>
        <path d="M44 70h12v22H44z" fill="${c.cloth}" stroke="${INK}" stroke-width=".8"/>
        <path d="M44 74q-8-4-10-12l3-2q3 6 8 8z" fill="${c.cloth}" stroke="${INK}" stroke-width=".7"/>
        <circle cx="50" cy="62" r="7.5" fill="${SKIN}" stroke="${INK}" stroke-width=".7"/>
        ${hat(50, 55, c.trim, c.cloth)}
        ${sym(32, 52, .8)}
      </g>`;
    }
    // Re
    return `<g>
      <path d="M33 140 38 76q12-7 24 0l5 64z" fill="${c.cloth}" stroke="${INK}" stroke-width=".9"/>
      <path d="M47 78h6v62h-6z" fill="#fbf6ea"/>
      ${[86, 98, 110, 122, 134].map(y => `<path d="M49.4 ${y}h1.2v3h-1.2z" fill="${INK}"/>`).join('')}
      <path d="M36 76q14 8 28 0l2 6q-16 8-32 0z" fill="#fbf6ea" stroke="${INK}" stroke-width=".6"/>
      <path d="M38 80q-8 12-6 28l5-1q0-12 5-20z" fill="${c.cloth}" stroke="${INK}" stroke-width=".8"/>
      <path d="M62 80q8 6 9 14l-4 2q-3-6-7-8z" fill="${c.cloth}" stroke="${INK}" stroke-width=".8"/>
      <circle cx="50" cy="62" r="10" fill="${SKIN}" stroke="${INK}" stroke-width=".7"/>
      <path d="M41 64q2 12 9 13 7-1 9-13-3 5-9 5t-9-5z" fill="#d9d2c4" stroke="${INK}" stroke-width=".5"/>
      <circle cx="46.5" cy="61" r=".9" fill="${INK}"/><circle cx="53.5" cy="61" r=".9" fill="${INK}"/>
      <path d="M39 53 41 40l5 7 4-9 4 9 5-7 2 13z" fill="#e3ab22" stroke="#7a4d0a" stroke-width=".9"/>
      <circle cx="50" cy="45" r="1.6" fill="#b8232f"/>
      ${sym(72, 96, .9)}
      <path d="M31 108v26" stroke="#e3ab22" stroke-width="2.4" stroke-linecap="round"/><circle cx="31" cy="106" r="3" fill="#e3ab22" stroke="#7a4d0a" stroke-width=".7"/>
    </g>`;
  }

  const FIG = { 8: 'Fante', 9: 'Cavallo', 10: 'Re' };
  function face(card) {
    const v = card % 10 + 1, s = Math.floor(card / 10), c = SUIT[s];
    const idx = `<text x="9" y="25" font-family="'Young Serif',Georgia,serif" font-size="21" fill="${c.ink}">${v}</text>
      <g transform="translate(15.5 34) scale(.36)">${pip(s)}</g>`;
    return `<rect x="1" y="1" width="98" height="158" rx="8" fill="#fbf6ea"/>
      <rect x="5" y="5" width="90" height="150" rx="5" fill="none" stroke="#d6c7a2" stroke-width="1"/>
      ${v <= 7 ? pips(v, s) : figure(v, s)}
      ${v >= 8 ? `<text x="50" y="151" text-anchor="middle" font-family="'Young Serif',Georgia,serif" font-size="9.5" fill="${c.ink}">${FIG[v]}</text>` : ''}
      ${idx}`;
  }

  // dorso: rosso con le stelle a otto punte delle maioliche
  const BACK = `<defs><pattern id="majo" width="18" height="18" patternUnits="userSpaceOnUse">
      <path d="M9 2.5 11 7l4.5 2L11 11l-2 4.5L7 11 2.5 9 7 7z" fill="#f6e3b8" opacity=".85"/>
      <circle cx="0" cy="0" r="1.6" fill="#f3c623"/><circle cx="18" cy="0" r="1.6" fill="#f3c623"/><circle cx="0" cy="18" r="1.6" fill="#f3c623"/><circle cx="18" cy="18" r="1.6" fill="#f3c623"/>
    </pattern></defs>
    <rect x="1" y="1" width="98" height="158" rx="8" fill="#fbf6ea"/>
    <rect x="5" y="5" width="90" height="150" rx="5" fill="#a11d2b"/>
    <rect x="9" y="9" width="82" height="142" rx="3" fill="url(#majo)"/>
    <rect x="9" y="9" width="82" height="142" rx="3" fill="none" stroke="#f6e3b8" stroke-width="1.2"/>
    <circle cx="50" cy="80" r="17" fill="#a11d2b" stroke="#f6e3b8" stroke-width="1.6"/>
    <path d="M50 66l3.8 9.2 9.2 3.8-9.2 3.8L50 92l-3.8-9.2L37 79l9.2-3.8z" fill="#f3c623"/>`;

  const sprite = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  sprite.setAttribute('width', '0'); sprite.setAttribute('height', '0');
  sprite.setAttribute('style', 'position:absolute');
  sprite.setAttribute('aria-hidden', 'true');
  let html = `<symbol id="c-back" viewBox="0 0 100 160">${BACK}</symbol>`;
  for (let i = 0; i < 40; i++) html += `<symbol id="c-${i}" viewBox="0 0 100 160">${face(i)}</symbol>`;
  sprite.innerHTML = html;
  const mount = () => document.body.prepend(sprite);
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
  window.NapoliCards = { pip };
})();
