/* Apilar — piezas de 4 cuadrados; completa líneas para borrarlas. */
App.register({
  id: 'tetris',
  name: 'Teretris',
  icon: ICONS.tetris,
  colors: ['#b06bff', '#6a2fe0'],
  tiers: [300, 1500, 4000],   // puntos: muy mal < 300 ≤ regular < 1500 ≤ casi bien < 4000 ≤ bien
  howto: { big: 'Completa líneas', lines: ['◀ ▶ mueven la pieza y ⟳ la gira', '▼ la baja y ⤓ la deja caer', 'Si las piezas llegan arriba, pierdes'] },

  start(api) {
    const COLS = 10, ROWS = 20;
    const SHAPES = {
      I: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]],
      O: [[1,1],[1,1]],
      T: [[0,1,0],[1,1,1],[0,0,0]],
      S: [[0,1,1],[1,1,0],[0,0,0]],
      Z: [[1,1,0],[0,1,1],[0,0,0]],
      J: [[1,0,0],[1,1,1],[0,0,0]],
      L: [[0,0,1],[1,1,1],[0,0,0]],
    };
    const COLORS = { I: '#3fd9f5', O: '#ffd23f', T: '#b36bff', S: '#4cd97b', Z: '#ff5a6e', J: '#4d7cff', L: '#ff9a3c' };

    // ----- Interfaz -----
    const wrap = document.createElement('div');
    wrap.className = 'tt-wrap';
    wrap.innerHTML = `
      <div class="tt-main">
        <div class="tt-board"></div>
        <div class="tt-side">
          <div class="tt-box"><small>Sig.</small><canvas class="tt-next"></canvas></div>
          <div class="tt-box"><small>Nivel</small><b class="tt-level">1</b></div>
          <div class="tt-box"><small>Líneas</small><b class="tt-lines">0</b></div>
        </div>
      </div>
      <div class="tt-controls">
        <button class="tt-btn" data-a="left" aria-label="Izquierda">◀</button>
        <button class="tt-btn" data-a="rotate" aria-label="Girar">⟳</button>
        <button class="tt-btn" data-a="right" aria-label="Derecha">▶</button>
        <button class="tt-btn" data-a="down" aria-label="Bajar">▼</button>
        <button class="tt-btn" data-a="drop" aria-label="Caer">⤓</button>
      </div>`;
    api.stage.appendChild(wrap);
    const main = wrap.querySelector('.tt-main');
    const boardHolder = wrap.querySelector('.tt-board');

    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const availH = main.clientHeight - 20, availW = main.clientWidth - 20 - 84;
    const CELL = Math.floor(Math.min(availH / ROWS, availW / COLS));
    const cv = document.createElement('canvas');
    cv.width = COLS * CELL * dpr; cv.height = ROWS * CELL * dpr;
    cv.style.width = COLS * CELL + 'px'; cv.style.height = ROWS * CELL + 'px';
    cv.style.borderRadius = '10px';
    cv.style.boxShadow = '0 0 0 1px #e4d5c0, 0 8px 20px -12px rgba(60,30,10,.35)';
    boardHolder.appendChild(cv);
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);

    const nextCv = wrap.querySelector('.tt-next');
    const NC = 14;
    nextCv.width = NC * 4 * dpr; nextCv.height = NC * 3 * dpr;
    nextCv.style.width = NC * 4 + 'px'; nextCv.style.height = NC * 3 + 'px';
    const nctx = nextCv.getContext('2d');
    nctx.scale(dpr, dpr);

    // ----- Estado -----
    const board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    let bag = [];
    const fromBag = () => {
      if (!bag.length) bag = Util.shuffle(Object.keys(SHAPES));
      return bag.pop();
    };
    let piece = null, nextType = fromBag();
    let score = 0, lines = 0, level = 1, dead = false, fallT = 0;

    const rotate = (m) => m[0].map((_, i) => m.map((r) => r[i]).reverse());
    const collides = (m, px, py) => {
      for (let y = 0; y < m.length; y++)
        for (let x = 0; x < m[y].length; x++) {
          if (!m[y][x]) continue;
          const bx = px + x, by = py + y;
          if (bx < 0 || bx >= COLS || by >= ROWS) return true;
          if (by >= 0 && board[by][bx]) return true;
        }
      return false;
    };

    const spawn = () => {
      const type = nextType;
      nextType = fromBag();
      const m = SHAPES[type].map((r) => r.slice());
      piece = { type, m, x: Math.floor((COLS - m[0].length) / 2), y: type === 'I' ? -1 : 0 };
      drawNext();
      if (collides(piece.m, piece.x, piece.y)) {
        dead = true;
        api.end(score, `${lines} líneas · nivel ${level}`);
      }
    };

    const addScore = (n) => { score += n; api.setScore(score); };

    const lock = () => {
      const { m, x, y, type } = piece;
      for (let r = 0; r < m.length; r++)
        for (let c = 0; c < m[r].length; c++)
          if (m[r][c] && y + r >= 0) board[y + r][x + c] = type;
      // líneas completas
      let cleared = 0;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (board[r].every(Boolean)) {
          board.splice(r, 1);
          board.unshift(Array(COLS).fill(null));
          cleared++; r++;
        }
      }
      if (cleared) {
        addScore([0, 100, 300, 500, 800][cleared] * level);
        lines += cleared;
        level = 1 + Math.floor(lines / 10);
        wrap.querySelector('.tt-lines').textContent = lines;
        wrap.querySelector('.tt-level').textContent = level;
      }
      spawn();
    };

    const move = (dx) => { if (!dead && !collides(piece.m, piece.x + dx, piece.y)) piece.x += dx; };
    const turn = () => {
      if (dead || piece.type === 'O') return;
      const m = rotate(piece.m);
      for (const [kx, ky] of [[0,0],[-1,0],[1,0],[-2,0],[2,0],[0,-1]]) {
        if (!collides(m, piece.x + kx, piece.y + ky)) { piece.m = m; piece.x += kx; piece.y += ky; return; }
      }
    };
    const down = (manual) => {
      if (dead) return false;
      if (!collides(piece.m, piece.x, piece.y + 1)) {
        piece.y++;
        if (manual) addScore(1);
        fallT = 0;
        return true;
      }
      lock();
      fallT = 0;
      return false;
    };
    const drop = () => {
      if (dead) return;
      let n = 0;
      while (!collides(piece.m, piece.x, piece.y + 1)) { piece.y++; n++; }
      addScore(n * 2);
      lock();
    };
    const actions = { left: () => move(-1), right: () => move(1), rotate: turn, down: () => down(true), drop };

    // ----- Controles: botones con repetición al mantener -----
    const timers = new Map();
    const release = (btn) => {
      const t = timers.get(btn);
      if (t) { clearTimeout(t.d); clearInterval(t.i); timers.delete(btn); }
      btn.classList.remove('on');
    };
    wrap.querySelectorAll('.tt-btn').forEach((btn) => {
      const a = btn.dataset.a;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.classList.add('on');
        actions[a]();
        if (a === 'left' || a === 'right' || a === 'down') {
          const t = { d: setTimeout(() => { t.i = setInterval(actions[a], a === 'down' ? 40 : 60); }, 170) };
          timers.set(btn, t);
        }
      });
      for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) btn.addEventListener(ev, () => release(btn));
    });
    // Tocar el tablero también gira la pieza
    cv.addEventListener('pointerdown', (e) => { e.preventDefault(); turn(); });

    const onKey = (e) => {
      const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'rotate', ArrowDown: 'down', Space: 'drop', KeyX: 'rotate' };
      const a = map[e.code];
      if (a) { e.preventDefault(); actions[a](); }
    };
    window.addEventListener('keydown', onKey);

    // ----- Dibujo -----
    const cell = (c, x, y, color, size, alpha) => {
      c.globalAlpha = alpha == null ? 1 : alpha;
      c.fillStyle = color;
      Util.roundRect(c, x * size + 1, y * size + 1, size - 2, size - 2, Math.max(2, size * 0.18));
      c.fill();
      c.fillStyle = 'rgba(255,255,255,.28)';
      c.fillRect(x * size + 3, y * size + 3, size - 6, Math.max(2, size * 0.14));
      c.globalAlpha = 1;
    };

    function draw() {
      ctx.fillStyle = '#fffaf3';
      ctx.fillRect(0, 0, COLS * CELL, ROWS * CELL);
      ctx.strokeStyle = 'rgba(90,60,30,.09)';
      ctx.lineWidth = 1;
      for (let x = 1; x < COLS; x++) { ctx.beginPath(); ctx.moveTo(x * CELL + .5, 0); ctx.lineTo(x * CELL + .5, ROWS * CELL); ctx.stroke(); }
      for (let y = 1; y < ROWS; y++) { ctx.beginPath(); ctx.moveTo(0, y * CELL + .5); ctx.lineTo(COLS * CELL, y * CELL + .5); ctx.stroke(); }
      for (let y = 0; y < ROWS; y++)
        for (let x = 0; x < COLS; x++)
          if (board[y][x]) cell(ctx, x, y, COLORS[board[y][x]], CELL);
      if (!piece || dead) return;
      // pieza fantasma
      let gy = piece.y;
      while (!collides(piece.m, piece.x, gy + 1)) gy++;
      piece.m.forEach((row, r) => row.forEach((v, c) => {
        if (v && gy + r >= 0) cell(ctx, piece.x + c, gy + r, COLORS[piece.type], CELL, 0.2);
      }));
      piece.m.forEach((row, r) => row.forEach((v, c) => {
        if (v && piece.y + r >= 0) cell(ctx, piece.x + c, piece.y + r, COLORS[piece.type], CELL);
      }));
    }

    function drawNext() {
      nctx.clearRect(0, 0, NC * 4, NC * 3);
      const m = SHAPES[nextType];
      const rows = m.filter((r) => r.some(Boolean));
      const w = m[0].length, h = rows.length;
      nctx.save();
      nctx.translate(((4 - w) * NC) / 2, ((3 - h) * NC) / 2);
      rows.forEach((row, r) => row.forEach((v, c) => { if (v) cell(nctx, c, r, COLORS[nextType], NC); }));
      nctx.restore();
    }

    spawn();
    const stopLoop = Util.loop((dt) => {
      if (!dead) {
        fallT += dt * 1000;
        const interval = Math.max(70, 800 - (level - 1) * 75);
        if (fallT >= interval) down(false);
      }
      draw();
    });

    return {
      destroy() {
        stopLoop();
        window.removeEventListener('keydown', onKey);
        timers.forEach((t) => { clearTimeout(t.d); clearInterval(t.i); });
      },
    };
  },
});
