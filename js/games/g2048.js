/* 2048 — desliza y une fichas iguales. */
App.register({
  id: '2048',
  name: '2048',
  icon: ICONS.g2048,
  colors: ['#ffb84d', '#ff6a3d'],
  tiers: [1000, 3000, 7000],   // puntos: muy mal < 1000 ≤ regular < 3000 ≤ casi bien < 7000 ≤ bien
  howto: { big: 'Desliza para mover las fichas', lines: ['Une las que tengan el mismo número', 'Intenta llegar a 2048'] },

  start(api) {
    const N = 4, SLIDE_MS = 110;
    const COLORS = {
      2: ['#efe9ff', '#4a3f7a'], 4: ['#e2d6ff', '#4a3f7a'], 8: ['#ffb36b', '#fff'], 16: ['#ff9455', '#fff'],
      32: ['#ff7555', '#fff'], 64: ['#ff5640', '#fff'], 128: ['#ffd35c', '#fff'], 256: ['#ffc93d', '#fff'],
      512: ['#ffbe1f', '#fff'], 1024: ['#c66bff', '#fff'], 2048: ['#8f4dff', '#fff'], big: ['#2c2350', '#fff'],
    };

    const wrap = document.createElement('div');
    wrap.className = 'g2-wrap';
    wrap.innerHTML = '<div class="g2-board"></div><div class="g2-help">Desliza para mover las fichas</div>';
    api.stage.appendChild(wrap);
    const boardEl = wrap.querySelector('.g2-board');

    const pos = (r, c) => `translate(calc(${c} * (100% + var(--g)) + var(--g)), calc(${r} * (100% + var(--g)) + var(--g)))`;
    for (let r = 0; r < N; r++)
      for (let c = 0; c < N; c++) {
        const d = document.createElement('div');
        d.className = 'g2-cell';
        d.style.transform = pos(r, c);
        boardEl.appendChild(d);
      }

    let grid = Array.from({ length: N }, () => Array(N).fill(null)); // grid[r][c] = tile
    let score = 0, won = false, over = false, busy = false, nextId = 1;
    const timeouts = [];
    const later = (fn, ms) => timeouts.push(setTimeout(fn, ms));

    const paint = (t) => {
      const [bg, fg] = COLORS[t.v] || COLORS.big;
      t.el.style.background = bg;
      t.el.style.color = fg;
      const digits = String(t.v).length;
      t.el.className = 'g2-tile' + (digits >= 3 ? ' d' + Math.min(digits, 5) : '');
      t.in.textContent = t.v;
    };

    const addTile = (r, c, v) => {
      const el = document.createElement('div');
      const inner = document.createElement('div');
      inner.className = 'in';
      el.appendChild(inner);
      const t = { id: nextId++, r, c, v, el, in: inner };
      paint(t);
      el.classList.add('new');
      el.style.transform = pos(r, c);
      boardEl.appendChild(el);
      grid[r][c] = t;
      return t;
    };

    const spawnRandom = () => {
      const empty = [];
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) if (!grid[r][c]) empty.push([r, c]);
      if (!empty.length) return;
      const [r, c] = empty[Math.floor(Math.random() * empty.length)];
      addTile(r, c, Math.random() < 0.9 ? 2 : 4);
    };

    const canMove = () => {
      for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++) {
          const t = grid[r][c];
          if (!t) return true;
          if (c < N - 1 && grid[r][c + 1] && grid[r][c + 1].v === t.v) return true;
          if (r < N - 1 && grid[r + 1][c] && grid[r + 1][c].v === t.v) return true;
        }
      return false;
    };

    // dir: 'left' | 'right' | 'up' | 'down'
    const move = (dir) => {
      if (over || busy) return;
      const lines = [];
      for (let i = 0; i < N; i++) {
        const line = [];
        for (let j = 0; j < N; j++) {
          if (dir === 'left') line.push([i, j]);
          if (dir === 'right') line.push([i, N - 1 - j]);
          if (dir === 'up') line.push([j, i]);
          if (dir === 'down') line.push([N - 1 - j, i]);
        }
        lines.push(line);
      }
      const newGrid = Array.from({ length: N }, () => Array(N).fill(null));
      const removed = [], merged = [];
      let moved = false;
      for (const line of lines) {
        let target = 0, last = null, lastMerged = false;
        for (const [r, c] of line) {
          const t = grid[r][c];
          if (!t) continue;
          if (last && last.v === t.v && !lastMerged) {
            // se fusiona con la anterior
            t.r = last.r; t.c = last.c;
            removed.push(t);
            last.v *= 2;
            merged.push(last);
            score += last.v;
            lastMerged = true;
            moved = true;
          } else {
            const [nr, nc] = line[target++];
            if (nr !== t.r || nc !== t.c) moved = true;
            t.r = nr; t.c = nc;
            newGrid[nr][nc] = t;
            last = t; lastMerged = false;
          }
        }
      }
      if (!moved) return;
      busy = true;
      grid = newGrid;
      // animación de deslizamiento
      for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
        const t = grid[r][c];
        if (t) { t.el.classList.remove('new', 'merged'); t.el.style.transform = pos(t.r, t.c); }
      }
      for (const t of removed) { t.el.style.transform = pos(t.r, t.c); t.el.style.zIndex = 0; }
      api.setScore(score);
      later(() => {
        for (const t of removed) t.el.remove();
        for (const t of merged) { paint(t); t.el.style.transform = pos(t.r, t.c); t.el.classList.add('merged'); }
        spawnRandom();
        busy = false;
        if (!won && merged.some((t) => t.v >= 2048)) {
          won = true;
          showWin();
        }
        if (!canMove()) {
          over = true;
          let max = 0;
          for (const row of grid) for (const t of row) if (t) max = Math.max(max, t.v);
          api.end(score, `Ficha más alta: ${max}`);
        }
      }, SLIDE_MS);
    };

    const showWin = () => {
      const h = Util.hint(api.stage, '¡Has formado 2048! 🎉 Sigue jugando');
      later(() => h.remove(), 2600);
    };

    // ----- Entrada: deslizar con el dedo o teclas -----
    let sx = 0, sy = 0, tracking = false;
    const onDown = (e) => { tracking = true; sx = e.clientX; sy = e.clientY; };
    const onUp = (e) => {
      if (!tracking) return;
      tracking = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
      else move(dy > 0 ? 'down' : 'up');
    };
    const stage = api.stage;
    stage.addEventListener('pointerdown', onDown);
    window.addEventListener('pointerup', onUp);
    const onKey = (e) => {
      const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
      if (map[e.code]) { e.preventDefault(); move(map[e.code]); }
    };
    window.addEventListener('keydown', onKey);

    spawnRandom();
    spawnRandom();

    return {
      destroy() {
        timeouts.forEach(clearTimeout);
        stage.removeEventListener('pointerdown', onDown);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('keydown', onKey);
      },
    };
  },
});
