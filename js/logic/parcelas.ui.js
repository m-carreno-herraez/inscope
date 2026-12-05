/* Parcelas — interfaz. Arrastra de una esquina a otra para crear una pieza rectangular;
   en las piezas de forma libre, pasa el dedo por cada casilla. Al soltar se confirma.
   Toca una pieza para quitarla. */
(function () {
  const E = ParcelasEngine, K = LogicKit;
  const PALETTE = ['#ffd6a5', '#bfe8b5', '#a9def0', '#cdbff5', '#f8c4e4', '#fbeaa0', '#b4cdf7', '#f6b8b0', '#c9ecd9', '#e2c6f2', '#f9d3c4', '#b8e6c9'];
  // Iconos de forma, centrados en (0,0) y escalados a s
  const SHAPE = {
    square: (s) => `<rect x="${-s / 2}" y="${-s / 2}" width="${s}" height="${s}" rx="${s * 0.12}"/>`,
    tall: (s) => `<rect x="${-s * 0.28}" y="${-s / 2}" width="${s * 0.56}" height="${s}" rx="${s * 0.1}"/>`,
    wide: (s) => `<rect x="${-s / 2}" y="${-s * 0.28}" width="${s}" height="${s * 0.56}" rx="${s * 0.1}"/>`,
    free: (s) => `<path d="M${-s / 2} ${-s / 2}h${s / 2}v${s / 2}h${s / 2}v${s / 2}h${-s}z"/>`,
  };

  K.register({
    id: 'parcelas',
    name: 'Parcelas',
    icon: ICONS.parcelas,
    colors: ['#4fd6a8', '#13936b'],
    desc: 'Reparte el tablero en piezas: cada una con una sola pista y sin huecos.',
    howto: {
      big: 'Reparte todo el tablero',
      lines: ['Cada pieza contiene exactamente una pista', 'El número dice cuántas casillas ocupa; el icono, su forma', 'Son rectángulos, salvo las del icono de forma libre', 'Arrastra para crear una pieza y tócala para quitarla'],
    },

    create(ctx) {
      const p = E.generate(ctx.diff, ctx.rand), N = p.N;
      const clueAt = new Int16Array(N * N).fill(-1);
      p.clues.forEach((cl, k) => { clueAt[cl.cell] = k; });
      let pieces = [];
      const hist = [];
      let erase = false, focus = null;

      // Colores: piezas vecinas (en la solución) siempre con colores distintos
      const own = new Int16Array(N * N);
      p.solution.forEach((cells, k) => cells.forEach((i) => { own[i] = k; }));
      const color = [];
      p.clues.forEach((_, k) => {
        const near = new Set();
        p.solution[k].forEach((i) => LogicCore.neighbors(i, N, N).forEach((j) => { if (own[j] !== k && color[own[j]] != null) near.add(color[own[j]]); }));
        let c = (k * 5) % PALETTE.length;
        while (near.has(c)) c = (c + 1) % PALETTE.length;
        color[k] = c;
      });

      ctx.board.classList.add('lg-framed');
      const svg = K.svg(ctx.board, N, N);
      let grid = '';
      for (let k = 1; k < N; k++) grid += `M${k} 0V${N}M0 ${k}H${N}`;

      const outline = (cells) => {
        const set = new Set(cells);
        let d = '';
        for (const i of cells) {
          const r = (i / N) | 0, c = i % N;
          if (r === 0 || !set.has(i - N)) d += `M${c} ${r}H${c + 1}`;
          if (r === N - 1 || !set.has(i + N)) d += `M${c} ${r + 1}H${c + 1}`;
          if (c === 0 || !set.has(i - 1)) d += `M${c} ${r}V${r + 1}`;
          if (c === N - 1 || !set.has(i + 1)) d += `M${c + 1} ${r}V${r + 1}`;
        }
        return d;
      };
      const fills = (cells, fill, cls) => cells.map((i) => `<rect class="${cls}" x="${i % N}" y="${(i / N) | 0}" width="1.01" height="1.01" fill="${fill}"/>`).join('');

      // Selección en curso a partir de las casillas recorridas con el dedo
      let painted = null;
      const selection = () => {
        const set = [...new Set(painted)];
        const ks = set.filter((i) => clueAt[i] >= 0);
        if (ks.length === 1 && p.clues[clueAt[ks[0]]].shape === 'free') return set;
        const b = E.bbox(N, set), out = [];
        for (let r = b.r0; r < b.r0 + b.h; r++) for (let c = b.c0; c < b.c0 + b.w; c++) out.push(r * N + c);
        return out;
      };

      const render = () => {
        const v = E.validate(p, pieces);
        let out = '';
        for (let i = 0; i < N * N; i++) {
          const r = (i / N) | 0, c = i % N;
          out += `<rect class="lg-cell pc-cell" style="--d:${r + c}" x="${c}" y="${r}" width="1.01" height="1.01"/>`;
        }
        const sel = painted ? selection() : null;
        const selSet = new Set(sel || []);
        pieces.forEach((pc) => {
          const hidden = sel && pc.cells.some((i) => selSet.has(i));
          out += fills(pc.cells, PALETTE[color[pc.clue]], 'pc-fill' + (hidden ? ' faded' : ''));
        });
        out += `<path class="pc-grid" d="${grid}"/>`;
        pieces.forEach((pc, idx) => { out += `<path class="pc-line${v.bad.has(idx) ? ' bad' : ''}" d="${outline(pc.cells)}"/>`; });
        if (sel) {
          const ks = sel.filter((i) => clueAt[i] >= 0).map((i) => clueAt[i]);
          const fill = ks.length === 1 ? PALETTE[color[ks[0]]] : ks.length ? '#f3b9c1' : '#e4dccf';
          out += fills(sel, fill, 'pc-sel') + `<path class="pc-line sel" d="${outline(sel)}"/>`;
        }
        if (focus) out += `<path class="lg-focus pc-focus" d="${outline(focus)}"/>`;
        // Pistas: número, icono de forma, ambos o ninguno
        p.clues.forEach((cl) => {
          const x = (cl.cell % N) + 0.5, y = ((cl.cell / N) | 0) + 0.5;
          let g = '';
          if (cl.num != null && cl.shape) {
            g = `<text x="${x - 0.08}" y="${y + 0.04}">${cl.num}</text><g class="pc-shape" transform="translate(${x + 0.27} ${y - 0.27})">${SHAPE[cl.shape](0.24)}</g>`;
          } else if (cl.num != null) g = `<text x="${x}" y="${y + 0.03}">${cl.num}</text>`;
          else if (cl.shape) g = `<g class="pc-shape" transform="translate(${x} ${y})">${SHAPE[cl.shape](0.4)}</g>`;
          else g = `<text class="any" x="${x}" y="${y + 0.03}">?</text>`;
          out += `<g class="pc-clue">${g}</g>`;
        });
        svg.innerHTML = out;
        ctx.progress(`Cubiertas ${v.covered}/${v.total}`);
        ctx.status(v.why || '');
        if (v.won && !painted) ctx.win();
      };

      const cellAt = (e) => {
        const { x, y } = K.point(svg, e, N, N);
        const r = Math.floor(y), c = Math.floor(x);
        return r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c;
      };
      const pieceAt = (i) => pieces.findIndex((pc) => pc.cells.includes(i));
      const save = () => hist.push(pieces.map((pc) => ({ clue: pc.clue, cells: pc.cells.slice() })));
      const removeAt = (i) => {
        const idx = pieceAt(i);
        if (idx < 0) return false;
        pieces.splice(idx, 1);
        return true;
      };
      const place = (cells) => {
        const ks = cells.filter((i) => clueAt[i] >= 0).map((i) => clueAt[i]);
        if (!ks.length) { ctx.flash('Cada pieza necesita una pista', 'error'); return; }
        if (ks.length > 1) { ctx.flash('Una pieza solo puede tener una pista', 'error'); return; }
        save();
        const set = new Set(cells);
        pieces = pieces.filter((pc) => pc.clue !== ks[0] && !pc.cells.some((i) => set.has(i)));
        pieces.push({ clue: ks[0], cells: cells.slice().sort((a, b) => a - b) });
      };

      // Paso a paso entre la última casilla y la del dedo, para no saltarse ninguna
      const extend = (to) => {
        let cur = painted[painted.length - 1];
        for (let guard = 0; cur !== to && guard < 2 * N; guard++) {
          const r = (cur / N) | 0, c = cur % N, tr = (to / N) | 0, tc = to % N;
          cur = Math.abs(tr - r) >= Math.abs(tc - c) ? cur + Math.sign(tr - r) * N : cur + Math.sign(tc - c);
          painted.push(cur);
        }
      };

      let down = -1, moved = false, erased = false;
      const onDown = (e) => {
        if (ctx.done) return;
        const i = cellAt(e);
        if (i < 0) return;
        svg.setPointerCapture(e.pointerId);
        down = i; moved = false; focus = null;
        if (erase) { save(); erased = removeAt(i); if (!erased) hist.pop(); render(); return; }
        painted = [i];
      };
      const onMove = (e) => {
        if (down < 0) return;
        const i = cellAt(e);
        if (i < 0) return;
        if (erase) {
          if (pieceAt(i) >= 0) { if (!erased) save(); erased = true; removeAt(i); render(); }
          return;
        }
        if (i === painted[painted.length - 1]) return;
        moved = true;
        extend(i);
        render();
      };
      const onUp = () => {
        if (down < 0) return;
        const i = down;
        down = -1;
        if (erase) { erased = false; return; }
        const cells = painted ? selection() : [];
        painted = null;
        if (!moved) {
          if (pieceAt(i) >= 0) { save(); removeAt(i); }
          else if (clueAt[i] >= 0) place([i]);
        } else place(cells);
        render();
      };
      svg.addEventListener('pointerdown', onDown);
      svg.addEventListener('pointermove', onMove);
      svg.addEventListener('pointerup', onUp);
      svg.addEventListener('pointercancel', () => { down = -1; painted = null; render(); });

      K.toggle(ctx, 'Eliminar piezas', erase, (on) => { erase = on; });
      render();

      return {
        reset() {
          if (!pieces.length) return;
          save();
          pieces = []; focus = null;
          render();
        },
        undo() {
          if (!hist.length) return false;
          pieces = hist.pop(); focus = null;
          render();
          return true;
        },
        hint() {
          const h = E.hint(p, pieces);
          if (!h) return false;
          save();
          if (h.type === 'wrong') { focus = pieces[h.piece].cells; pieces.splice(h.piece, 1); }
          else { pieces.push({ clue: h.clue, cells: h.cells }); focus = h.cells; }
          ctx.flash(h.type === 'wrong' ? 'Esta pieza no era correcta: la he quitado' : h.text, h.type === 'wrong' ? 'error' : 'info');
          render();
          return true;
        },
      };
    },
  });
})();
