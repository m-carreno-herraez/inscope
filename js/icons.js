/* Iconos de cada juego, todos basados en el ">" del logo. SVG en línea (viewBox 0–100). */
(function () {
  // Forma del ">" (proporciones tomadas del logo)
  const PTS = [[0, 0], [100, 41.9], [100, 63.2], [0, 100], [0, 72.1], [56.3, 51.5], [0, 28.7]];
  const D = 'M' + PTS.map((p) => p.join(' ')).join(' L') + ' Z';
  const svg = (inner) => `<svg viewBox="-4 -4 108 108" aria-hidden="true">${inner}</svg>`;
  const clip = (id) => `<defs><clipPath id="${id}"><path d="${D}"/></clipPath></defs>`;

  const inside = (x, y) => {
    let ok = false;
    for (let i = 0, j = PTS.length - 1; i < PTS.length; j = i++) {
      const [xi, yi] = PTS[i], [xj, yj] = PTS[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ok = !ok;
    }
    return ok;
  };

  // Teclas: ">" blanco con teclas negras y separaciones
  const piano = svg(
    clip('ic-piano') +
    `<path d="${D}" fill="#fff"/>` +
    `<g clip-path="url(#ic-piano)" fill="#1d1f2e">
       <rect x="25" y="0" width="25" height="44"/>
       <rect x="75" y="38" width="25" height="18"/>
       <rect x="0" y="70" width="25" height="30"/>
       <rect x="24.2" y="0" width="1.6" height="100"/>
       <rect x="49.2" y="0" width="1.6" height="100"/>
       <rect x="74.2" y="0" width="1.6" height="100"/>
     </g>`
  );

  // Aleteo: ">" blanco con un matraz burbujeante en el hueco (temática laboratorio)
  const flappy = svg(
    `<path d="${D}" fill="#fff"/>
     <g transform="translate(19 49)">
       <path d="M-4 -14 L4 -14 L4 -5 L12 12 Q13 15 10 15 L-10 15 Q-13 15 -12 12 L-4 -5 Z" fill="#fff"/>
       <path d="M-8 4 L8 4 L12 12 Q13 15 10 15 L-10 15 Q-13 15 -12 12 Z" fill="#7df0c0"/>
       <rect x="-6" y="-17" width="12" height="4" rx="1.5" fill="#fff"/>
       <circle cx="-3" cy="8" r="1.8" fill="#fff" opacity=".85"/>
       <circle cx="3" cy="10.5" r="1.4" fill="#fff" opacity=".85"/>
     </g>`
  );

  // Apilar: ">" hecho de cuadraditos, con una pieza amarilla en la punta
  let cells = '';
  const N = 10, s = 100 / N;
  for (let r = 0; r < N; r++)
    for (let c = 0; c < N; c++) {
      const cx = (c + 0.5) * s, cy = (r + 0.5) * s;
      if (!inside(cx, cy)) continue;
      const tip = c >= N - 2;
      cells += `<rect x="${c * s + 0.8}" y="${r * s + 0.8}" width="${s - 1.6}" height="${s - 1.6}" rx="1.8" fill="${tip ? '#ffd23f' : '#fff'}"/>`;
    }
  const tetris = svg(cells);

  // 2048: el ">" partido en fichas numeradas (2 · 4 · 8 · 4 · 2) que crecen hacia la punta
  const T = { 2: ['#fff', '#ff6a3d'], 4: ['#ffe1c2', '#c2410c'], 8: ['#b8330f', '#fff'] };
  const seg = [
    // [x, y, w, h, valor, xTexto, yTexto]
    [-2, -2, 33.6, 52.3, 2, 16, 26],
    [34.2, -2, 31.6, 52.3, 4, 50, 40],
    [-2, 52.7, 33.6, 50, 2, 16, 85],
    [34.2, 52.7, 31.6, 50, 4, 50, 73],
    [68.4, -2, 36, 104, 8, 84, 57],
  ];
  const g2048 = svg(
    clip('ic-2048') +
    `<g clip-path="url(#ic-2048)">` +
    seg.map(([x, y, w, h, v]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${T[v][0]}"/>`).join('') +
    `</g>` +
    seg.map(([, , , , v, tx, ty]) => `<text x="${tx}" y="${ty}" text-anchor="middle" font-size="16" fill="${T[v][1]}" font-family="'Peace Sans', sans-serif">${v}</text>`).join('')
  );

  // Trivia: ">" blanco con una interrogación en el hueco
  const trivia = svg(
    `<path d="${D}" fill="#fff"/>
     <text x="17" y="62" text-anchor="middle" font-size="28" fill="#fff" font-family="'Peace Sans', sans-serif">?</text>`
  );

  // Bloq: ">" troceado en bloques de colores; la punta es un bloque ya "unido"
  const up = ['#2e365c', '#ef97a6', '#fdf3ea'], down = ['#fdf3ea', '#e3caa5', '#2e365c'];
  let blocks = '';
  for (let i = 0; i < 3; i++) {
    const x = i * 25 + (i ? 1.2 : -2), w = 25 - (i ? 2.4 : -0.8);
    blocks += `<rect x="${x}" y="-2" width="${w}" height="${51.5 - 1.2 + 2}" rx="0" fill="${up[i]}"/>`;
    blocks += `<rect x="${x}" y="${51.5 + 1.2}" width="${w}" height="${50}" rx="0" fill="${down[i]}"/>`;
  }
  blocks += `<rect x="76.2" y="-2" width="30" height="104" fill="#2e365c"/>`;
  const bloq = svg(clip('ic-bloq') + `<g clip-path="url(#ic-bloq)">${blocks}</g>`);

  // Lógica (carpeta): ">" blanco con un tablerito de 2x2 en la punta
  const logica = svg(
    `<path d="${D}" fill="#fff"/>
     <rect x="61" y="40" width="11" height="11" rx="2" fill="#ffc24d"/>
     <rect x="74" y="40" width="11" height="11" rx="2" fill="#3d5bd9"/>
     <rect x="61" y="53" width="11" height="11" rx="2" fill="#5cc8e6"/>
     <rect x="74" y="53" width="11" height="11" rx="2" fill="#ef5a2a"/>`
  );

  // Coronas: ">" blanco con una corona en el hueco
  const coronas = svg(
    `<path d="${D}" fill="#fff"/>
     <g transform="translate(18 51) scale(1.1)" fill="#fff">
       <path d="M-11 6 L-13 -7 L-5.5 -0.5 L0 -10 L5.5 -0.5 L13 -7 L11 6 Z"/>
       <rect x="-11" y="8" width="22" height="3.2" rx="1.4"/>
     </g>`
  );

  // Hilo: ">" blanco recorrido por un hilo de punta a punta
  const hilo = svg(
    `<path d="${D}" fill="#fff"/>
     <polyline points="7,16 80,47 80,57 7,84" fill="none" stroke="#ef5a2a" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
     <circle cx="7" cy="16" r="6.5" fill="#2a2133"/>
     <circle cx="7" cy="84" r="6.5" fill="#2a2133"/>`
  );

  // Parcelas: el ">" partido en tres piezas
  const parcelas = svg(
    `<path d="M-2 0 L48 20.95 L48 48.95 L-2 28.7 Z" fill="#fff"/>
     <path d="M-2 72.1 L48 53.8 L48 81.6 L-2 100 Z" fill="#c9f5e3"/>
     <path d="M52 22.6 L100 41.9 L100 63.2 L52 80.3 L52 53.1 L58.3 51.5 L52 49.8 Z" fill="#fff"/>
 <text x="77" y="60" text-anchor="middle" font-size="22" fill="#13936b" font-family="'Peace Sans', sans-serif">4</text>`
  );

  // Sol y Luna: un sol en el hueco y una luna en la punta del ">"
  const solyluna = svg(
    `<path d="${D}" fill="#fff"/>
     <circle cx="18" cy="50" r="9" fill="#ffd23f"/>
     <circle cx="76" cy="52" r="9.5" fill="#5b4fd6"/>
     <circle cx="80.5" cy="48" r="8" fill="#fff"/>`
  );

  window.ICONS = { piano, flappy, tetris, g2048, trivia, bloq, logica, coronas, hilo, parcelas, solyluna };
})();
