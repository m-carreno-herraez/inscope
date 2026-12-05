/* Coronas — interfaz. Toca: vacía → ✕ → corona → vacía. Arrastra para marcar varias ✕. */
(function () {
  const E = CoronasEngine, K = LogicKit;
  const PALETTE = ['#f4c7c3', '#fbe1a6', '#c8e6c3', '#bcd8f1', '#dacbf1', '#f8d0a6', '#bde5df', '#e7dfcd', '#f1c4dd'];
  const CROWN = '<path d="M-.31 .17 L-.36 -.19 L-.15 -.01 L0 -.27 L.15 -.01 L.36 -.19 L.31 .17 Z"/><rect x="-.31" y=".21" width=".62" height=".08" rx=".03"/>';
  let autoX = false;   // se recuerda durante la visita

  const cross = (x, y, cls) =>
    `<path class="${cls}" d="M${x - 0.15} ${y - 0.15}L${x + 0.15} ${y + 0.15}M${x + 0.15} ${y - 0.15}L${x - 0.15} ${y + 0.15}"/>`;

  K.register({
    id: 'coronas',
    name: 'Coronas',
    icon: ICONS.coronas,
    colors: ['#b78bff', '#7a3fe0'],
    desc: 'Una corona por fila, columna y color. Nunca pueden tocarse.',
    howto: {
      big: 'Una corona por fila, columna y color',
      lines: ['Dos coronas no pueden tocarse, ni siquiera en diagonal', 'Toca una vez para ✕, dos para corona y tres para borrar', 'Arrastra para marcar varias ✕ seguidas'],
    },

    create(ctx) {
      const p = E.generate(ctx.diff, ctx.rand), N = p.N;
      let marks = new Array(N * N).fill(E.EMPTY);
      const hist = [];
      let focus = -1, pop = -1;
      ctx.board.classList.add('lg-framed');
      const svg = K.svg(ctx.board, N, N);

      // Capa fija: colores de las regiones, rejilla fina y bordes gruesos entre regiones
      let fixed = '';
      for (let i = 0; i < N * N; i++) {
        const r = (i / N) | 0, c = i % N;
        fixed += `<rect class="lg-cell" style="--d:${r + c}" x="${c}" y="${r}" width="1.01" height="1.01" fill="${PALETTE[p.regions[i]]}"/>`;
      }
      let thin = '', thick = '';
      const edge = (border, d) => { if (border) thick += d; else thin += d; };
      for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++) {
          const i = r * N + c;
          if (c < N - 1) edge(p.regions[i] !== p.regions[i + 1], `M${c + 1} ${r}V${r + 1}`);
          if (r < N - 1) edge(p.regions[i] !== p.regions[i + N], `M${c} ${r + 1}H${c + 1}`);
        }
      fixed += `<path class="qn-thin" d="${thin}"/><path class="qn-thick" d="${thick}"/>`;

      const render = () => {
        const v = E.validate(p, marks);
        const blk = autoX ? E.blocked(p, marks) : null;
        let dyn = '';
        for (let i = 0; i < N * N; i++) {
          const r = (i / N) | 0, c = i % N, x = c + 0.5, y = r + 0.5;
          if (v.conflicts.has(i)) dyn += `<rect class="qn-bad" x="${c + 0.04}" y="${r + 0.04}" width=".92" height=".92" rx=".1"/>`;
          if (marks[i] === E.QUEEN) dyn += `<g transform="translate(${x} ${y})"><g class="qn-crown${v.conflicts.has(i) ? ' bad' : ''}${i === pop ? ' pop' : ''}">${CROWN}</g></g>`;
          else if (marks[i] === E.CROSS) dyn += cross(x, y, 'qn-x');
          else if (blk && blk[i]) dyn += cross(x, y, 'qn-x auto');
          if (i === focus) dyn += `<rect class="lg-focus" x="${c + 0.06}" y="${r + 0.06}" width=".88" height=".88" rx=".12"/>`;
        }
        svg.innerHTML = fixed + dyn;
        pop = -1;
        ctx.progress(`Coronas ${v.queens}/${N}`);
        const why = ['fila', 'columna', 'region', 'toque'].find((k) => v.reasons.has(k));
        ctx.status(why ? { fila: 'Dos coronas en la misma fila', columna: 'Dos coronas en la misma columna', region: 'Dos coronas en el mismo color', toque: 'Dos coronas se están tocando' }[why] : '');
        if (v.won) ctx.win();
      };

      const cellAt = (e) => {
        const { x, y } = K.point(svg, e, N, N);
        const r = Math.floor(y), c = Math.floor(x);
        return r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c;
      };
      const commit = (snap) => { if (snap.some((m, i) => m !== marks[i])) hist.push(snap); };

      // Toque = ciclo de estados · arrastre = marcar ✕ en las casillas vacías
      let down = -1, last = -1, dragging = false, snap = null;
      const onDown = (e) => {
        if (ctx.done) return;
        const i = cellAt(e);
        if (i < 0) return;
        svg.setPointerCapture(e.pointerId);
        down = last = i; dragging = false; snap = marks.slice(); focus = -1;
      };
      const paintX = (i) => { if (marks[i] === E.EMPTY) marks[i] = E.CROSS; };
      const onMove = (e) => {
        if (down < 0) return;
        const i = cellAt(e);
        if (i < 0 || i === last) return;
        if (!dragging) { dragging = true; paintX(down); }
        // Recorre las casillas intermedias por si el dedo va rápido
        for (let guard = 0; last !== i && guard < 2 * N; guard++) {
          const r = (last / N) | 0, c = last % N, tr = (i / N) | 0, tc = i % N;
          last = Math.abs(tr - r) >= Math.abs(tc - c) ? last + Math.sign(tr - r) * N : last + Math.sign(tc - c);
          paintX(last);
        }
        render();
      };
      const onUp = () => {
        if (down < 0) return;
        if (!dragging) {
          marks[down] = (marks[down] + 1) % 3;
          if (marks[down] === E.QUEEN) pop = down;
        }
        down = -1;
        commit(snap);
        render();
      };
      svg.addEventListener('pointerdown', onDown);
      svg.addEventListener('pointermove', onMove);
      svg.addEventListener('pointerup', onUp);
      svg.addEventListener('pointercancel', onUp);

      K.toggle(ctx, 'Marcar ✕ automáticas', autoX, (on) => { autoX = on; render(); });
      render();

      return {
        reset() {
          if (marks.every((m) => m === E.EMPTY)) return;
          hist.push(marks.slice());
          marks.fill(E.EMPTY); focus = -1;
          render();
        },
        undo() {
          if (!hist.length) return false;
          marks = hist.pop(); focus = -1;
          render();
          return true;
        },
        hint() {
          const h = E.hint(p, marks);
          if (!h) return false;
          hist.push(marks.slice());
          marks[h.cell] = h.type === 'place' ? E.QUEEN : E.EMPTY;
          if (h.type === 'place') pop = h.cell;
          focus = h.cell;
          ctx.flash(h.text, h.type === 'place' ? 'info' : 'error');
          render();
          return true;
        },
      };
    },
  });
})();
