/* Sol y Luna — interfaz. Toca una casilla: vacía → sol → luna → vacía.
   Las casillas de partida están bloqueadas. A la derecha y debajo, el recuento de
   soles y lunas de cada fila y columna. */
(function () {
  const E = SolLunaEngine, K = LogicKit;
  const GAP = 0.08, M = 0.82;   // separación entre casillas y margen para los recuentos
  let RAYS = '';
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
    RAYS += `M${(c * 0.25).toFixed(3)} ${(s * 0.25).toFixed(3)}L${(c * 0.33).toFixed(3)} ${(s * 0.33).toFixed(3)}`;
  }
  const BG = { cell: '#ffffff', given: '#efe6d7', bad: '#fde4e7' };
  const sun = (x, y, cls = '') => `<g transform="translate(${x} ${y})"><g class="sl-sun ${cls}"><circle r=".17"/><path d="${RAYS}"/></g></g>`;
  const moon = (x, y, bg, cls = '') =>
    `<g transform="translate(${x} ${y})"><g class="sl-moon ${cls}"><circle r=".22"/><circle cx=".1" cy="-.08" r=".18" fill="${bg}"/></g></g>`;

  K.register({
    id: 'solyluna',
    name: 'Sol y Luna',
    icon: ICONS.solyluna,
    colors: ['#ffc24d', '#6a5ae0'],
    desc: 'Mismos soles que lunas en cada fila y columna, sin tres iguales seguidos.',
    howto: {
      big: 'Equilibra soles y lunas',
      lines: ['Cada fila y columna lleva tantos soles como lunas', 'Nunca tres símbolos iguales seguidos', '= une casillas iguales y × casillas distintas', 'Toca: sol → luna → vacía'],
    },

    create(ctx) {
      const p = E.generate(ctx.diff, ctx.rand), N = p.N, half = N / 2, V = N + M;
      let g = p.givens.slice();
      const hist = [];
      let focus = -1, pop = -1;
      const svg = K.svg(ctx.board, V, V);

      const render = () => {
        const v = E.validate(p, g);
        let out = '';
        for (let i = 0; i < N * N; i++) {
          const r = (i / N) | 0, c = i % N, x = c + 0.5, y = r + 0.5;
          const given = !!p.givens[i], bad = v.badCells.has(i);
          const bg = bad ? BG.bad : given ? BG.given : BG.cell;
          out += `<rect class="lg-cell sl-cell${given ? ' given' : ''}${bad ? ' bad' : ''}" style="--d:${r + c}" x="${c + GAP / 2}" y="${r + GAP / 2}" width="${1 - GAP}" height="${1 - GAP}" rx=".16" fill="${bg}"/>`;
          const cls = (given ? 'given' : '') + (i === pop ? ' pop' : '');
          if (g[i] === E.SUN) out += sun(x, y, cls);
          else if (g[i] === E.MOON) out += moon(x, y, bg, cls);
          if (i === focus) out += `<rect class="lg-focus" x="${c + 0.07}" y="${r + 0.07}" width=".86" height=".86" rx=".16"/>`;
        }
        // Signos = y × sobre la línea que separa las dos casillas
        p.signs.forEach((sg, k) => {
          const r = (sg.a / N) | 0, c = sg.a % N, horiz = sg.b === sg.a + 1;
          const x = horiz ? c + 1 : c + 0.5, y = horiz ? r + 0.5 : r + 1;
          const glyph = sg.eq
            ? `M${x - 0.06} ${y - 0.035}h.12M${x - 0.06} ${y + 0.035}h.12`
            : `M${x - 0.048} ${y - 0.048}l.096 .096M${x + 0.048} ${y - 0.048}l-.096 .096`;
          out += `<g class="sl-sign${v.badSigns.has(k) ? ' bad' : ''}"><circle cx="${x}" cy="${y}" r=".13"/><path d="${glyph}"/></g>`;
        });
        // Recuentos: filas a la derecha, columnas debajo
        const counter = (li, x0, y0) => {
          const [s, m] = v.counts[li];
          const cls = (n) => (n > half ? ' over' : n === half ? ' full' : '');
          return `<circle class="sl-dot sun" cx="${x0}" cy="${y0}" r=".07"/><text class="sl-count${cls(s)}" x="${x0 + 0.13}" y="${y0}">${s}</text>` +
            `<circle class="sl-dot moon" cx="${x0}" cy="${y0 + 0.34}" r=".07"/><text class="sl-count${cls(m)}" x="${x0 + 0.13}" y="${y0 + 0.34}">${m}</text>`;
        };
        for (let r = 0; r < N; r++) out += counter(r, N + 0.24, r + 0.33);
        for (let c = 0; c < N; c++) out += counter(N + c, c + 0.32, N + 0.27);
        svg.innerHTML = out;
        pop = -1;
        ctx.progress(`Casillas ${v.filled}/${v.total}`);
        ctx.status(v.reasons[0] || '');
        if (v.won) ctx.win();
      };

      const cellAt = (e) => {
        const { x, y } = K.point(svg, e, V, V);
        const r = Math.floor(y), c = Math.floor(x);
        return r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c;
      };
      let down = -1;
      const onDown = (e) => {
        if (ctx.done) return;
        down = cellAt(e);
        if (down >= 0) svg.setPointerCapture(e.pointerId);
      };
      const onUp = (e) => {
        const i = cellAt(e);
        if (down < 0 || i !== down) { down = -1; return; }
        down = -1;
        if (p.givens[i]) { ctx.flash('Esta casilla viene dada'); return; }
        hist.push(g.slice());
        g[i] = (g[i] + 1) % 3;
        pop = g[i] ? i : -1;
        focus = -1;
        render();
      };
      svg.addEventListener('pointerdown', onDown);
      svg.addEventListener('pointerup', onUp);
      svg.addEventListener('pointercancel', () => { down = -1; });
      render();

      return {
        reset() {
          if (g.every((x, i) => x === p.givens[i])) return;
          hist.push(g.slice());
          g = p.givens.slice(); focus = -1;
          render();
        },
        undo() {
          if (!hist.length) return false;
          g = hist.pop(); focus = -1;
          render();
          return true;
        },
        hint() {
          const h = E.hint(p, g);
          if (!h) return false;
          hist.push(g.slice());
          g[h.cell] = h.type === 'place' ? h.value : 0;
          if (h.type === 'place') pop = h.cell;
          focus = h.cell;
          ctx.flash(h.text, h.type === 'place' ? 'info' : 'error', 3400);
          render();
          return true;
        },
      };
    },
  });
})();
