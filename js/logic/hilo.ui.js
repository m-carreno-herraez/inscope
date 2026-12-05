/* Hilo — interfaz. Pon el dedo en el 1 y arrastra por las casillas contiguas.
   Volver sobre la casilla anterior deshace el último paso; tocar una casilla del hilo
   lo recorta hasta ahí para seguir desde ese punto. */
(function () {
  const E = HiloEngine, K = LogicKit;

  K.register({
    id: 'hilo',
    name: 'Hilo',
    icon: ICONS.hilo,
    colors: ['#ffa36b', '#ef5a2a'],
    desc: 'Une los números en orden con un solo hilo que pase por todas las casillas.',
    howto: {
      big: 'Pasa por todas las casillas',
      lines: ['Empieza en el 1 y arrastra el dedo sin levantarlo', 'Pasa por los números en orden y acaba en el último', 'Sin diagonales y sin atravesar paredes', 'Vuelve hacia atrás para deshacer'],
    },

    create(ctx) {
      const p = E.generate(ctx.diff, ctx.rand), N = p.N, L = N * N;
      const walls = E.wallSetOf(p);
      const start = p.nums.indexOf(1);
      let path = [];
      const hist = [];
      ctx.board.classList.add('lg-framed');
      const svg = K.svg(ctx.board, N, N);
      const center = (i) => [(i % N) + 0.5, ((i / N) | 0) + 0.5];

      // Capa fija: casillas, rejilla y paredes
      let grid = '';
      for (let k = 1; k < N; k++) grid += `M${k} 0V${N}M0 ${k}H${N}`;
      const wallD = p.walls.map(([a, b]) => {
        const ra = (a / N) | 0, ca = a % N;
        return b === a + 1 ? `M${ca + 1} ${ra}V${ra + 1}` : `M${ca} ${ra + 1}H${ca + 1}`;
      }).join('');

      const render = () => {
        const v = E.validate(p, path, walls);
        const inPath = new Set(path);
        let out = '';
        for (let i = 0; i < L; i++) {
          const r = (i / N) | 0, c = i % N;
          out += `<rect class="lg-cell zp-cell${inPath.has(i) ? ' on' : ''}" style="--d:${r + c}" x="${c}" y="${r}" width="1.01" height="1.01"/>`;
        }
        out += `<path class="zp-grid" d="${grid}"/>`;
        if (path.length > 1) out += `<polyline class="zp-path" points="${path.map((i) => center(i).join(',')).join(' ')}"/>`;
        else if (path.length === 1) { const [x, y] = center(path[0]); out += `<circle class="zp-dot" cx="${x}" cy="${y}" r=".17"/>`; }
        if (wallD) out += `<path class="zp-wall" d="${wallD}"/>`;
        p.nums.forEach((n, i) => {
          if (!n) return;
          const [x, y] = center(i);
          out += `<g class="zp-num${inPath.has(i) ? ' on' : ''}"><circle cx="${x}" cy="${y}" r=".3"/><text x="${x}" y="${y}">${n}</text></g>`;
        });
        if (path.length && !ctx.done) {
          const [x, y] = center(path[path.length - 1]);
          out += `<circle class="zp-head" cx="${x}" cy="${y}" r=".38"/>`;
        }
        svg.innerHTML = out;
        ctx.progress(`Casillas ${v.count}/${v.total}`);
        ctx.status(v.atEnd && !v.won ? 'Has llegado al final, pero faltan casillas' : '');
        if (v.won) ctx.win();
      };

      const cellAt = (e) => {
        const { x, y } = K.point(svg, e, N, N);
        const r = Math.floor(y), c = Math.floor(x);
        return r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c;
      };
      let lastWhy = '';
      const tryStep = (to) => {
        const s = E.canStep(p, path, to, walls);
        if (s.ok) { path.push(to); return true; }
        if (s.why && s.why !== lastWhy) { lastWhy = s.why; ctx.flash(s.why, 'error', 1800); }
        return false;
      };
      // Avanza hacia la casilla bajo el dedo, paso a paso (por si el dedo va rápido)
      const follow = (target) => {
        for (let guard = 0; guard < 2 * N; guard++) {
          const head = path[path.length - 1];
          if (head === target) return;
          const at = path.indexOf(target);
          if (at >= 0) {
            // Volver atrás sobre el propio hilo deshace los últimos pasos
            if (at >= path.length - 4) path.length = at + 1;
            return;
          }
          const hr = (head / N) | 0, hc = head % N, tr = (target / N) | 0, tc = target % N;
          const dr = Math.sign(tr - hr), dc = Math.sign(tc - hc);
          const vert = dr ? [head + dr * N] : [], hor = dc ? [head + dc] : [];
          const steps = Math.abs(tr - hr) >= Math.abs(tc - hc) ? vert.concat(hor) : hor.concat(vert);
          if (!steps.some((s) => tryStep(s))) return;
        }
      };

      let dragging = false, snap = null;
      const onDown = (e) => {
        if (ctx.done) return;
        const i = cellAt(e);
        if (i < 0) return;
        snap = path.slice(); lastWhy = '';
        if (!path.length) {
          if (i !== start) { ctx.flash('Empieza en el 1', 'error', 1800); return; }
          path = [start];
        } else {
          const at = path.indexOf(i);
          if (at >= 0) path.length = at + 1;
          else if (!tryStep(i)) { ctx.flash('Continúa desde el final del hilo', 'error', 1800); return; }
        }
        dragging = true;
        svg.setPointerCapture(e.pointerId);
        render();
      };
      const onMove = (e) => {
        if (!dragging) return;
        const i = cellAt(e);
        if (i < 0) return;
        const before = path.length, head = path[before - 1];
        follow(i);
        if (path.length !== before || path[path.length - 1] !== head) render();
      };
      const onUp = () => {
        if (!dragging) return;
        dragging = false;
        if (snap.length !== path.length || snap.some((c, k) => c !== path[k])) hist.push(snap);
        render();
      };
      svg.addEventListener('pointerdown', onDown);
      svg.addEventListener('pointermove', onMove);
      svg.addEventListener('pointerup', onUp);
      svg.addEventListener('pointercancel', onUp);
      render();

      return {
        reset() {
          if (!path.length) return;
          hist.push(path.slice());
          path = [];
          render();
        },
        undo() {
          if (!hist.length) return false;
          path = hist.pop();
          render();
          return true;
        },
        hint() {
          const h = E.hint(p, path);
          if (!h) return false;
          hist.push(path.slice());
          path = h.path;
          ctx.flash(h.text, h.type === 'cut' ? 'error' : 'info');
          render();
          return true;
        },
      };
    },
  });
})();
