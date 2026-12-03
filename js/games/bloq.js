/* Bloq — arrastra bloques en horizontal o vertical y junta los del mismo color.
   Empiezas con 20 puntos. Cada movimiento cuesta 1 punto (da igual cuántas casillas).
   Al unir bloques del mismo color ganas puntos según el tamaño final del bloque:
   2 casillas → 1, 3 → 2, 4 → 8, 5 → 32, 6 → 128… (x4 a partir de 3).
   Tablero aleatorio en cada partida. "Terminar" cierra la partida. */
App.register({
  id: 'bloq',
  name: 'Bloq',
  icon: ICONS.bloq,
  colors: ['#ef6a5a', '#b31b1e'],
  tiers: [20, 30, 60],   // puntos: muy mal < 20 ≤ regular < 30 ≤ casi bien < 60 ≤ bien
  howto: { big: 'Arrastra los bloques', lines: ['Júntalos con otro del mismo color', 'Cada movimiento cuesta 1 punto', 'Empiezas con 20 · «Terminar» cierra la partida'] },

  start(api) {
    const COLS = 6, ROWS = 8, START_POINTS = 20;
    const PALETTE = ['#b31b1e', '#2e365c', '#ef97a6', '#e85a2b', '#e3caa5'];
    const BG = '#fdf3ea', LINE = '#7d6a5e';

    const pointsFor = (size) => (size < 2 ? 0 : size === 2 ? 1 : 2 * Math.pow(4, size - 3));

    // ----- Interfaz -----
    const wrap = document.createElement('div');
    wrap.className = 'bq-wrap';
    wrap.innerHTML = `
      <div class="bq-board"></div>
      <div class="bq-bar">
        <span class="bq-info">Junta bloques del mismo color</span>
        <button class="btn primary bq-end">Terminar</button>
      </div>`;
    api.stage.appendChild(wrap);
    const holder = wrap.querySelector('.bq-board');

    const S = Math.floor(Math.min((holder.clientWidth - 8) / COLS, (holder.clientHeight - 8) / ROWS));
    const BW = S * COLS, BH = S * ROWS, PAD = 4;
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const cv = document.createElement('canvas');
    cv.width = (BW + PAD * 2) * dpr; cv.height = (BH + PAD * 2) * dpr;
    cv.style.width = BW + PAD * 2 + 'px'; cv.style.height = BH + PAD * 2 + 'px';
    holder.appendChild(cv);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // ----- Estado: grid[r][c] = id de grupo; groups: id → { color, cells: [[r,c],…] } -----
    let grid, groups, nextId = 1;
    let points = START_POINTS, moves = 0, best = 1, over = false;

    const inside = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < COLS;
    const neighbors = (r, c) => [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => inside(a, b));

    function generate() {
      grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      groups = new Map();
      const cells = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) cells.push([r, c]);
      for (const [r, c] of Util.shuffle(cells)) {
        if (grid[r][c] !== null || Math.random() > 0.78) continue;
        // forma: casilla suelta o barra de 2 (horizontal / vertical)
        let shape = [[r, c]];
        const roll = Math.random();
        const tryBar = (dr, dc) => inside(r + dr, c + dc) && grid[r + dr][c + dc] === null ? [[r, c], [r + dr, c + dc]] : null;
        if (roll < 0.09) shape = tryBar(0, 1) || shape;
        else if (roll < 0.18) shape = tryBar(1, 0) || shape;
        // color que no toque a otro bloque del mismo color
        const own = new Set(shape.map(([a, b]) => a + ',' + b));
        const banned = new Set();
        for (const [a, b] of shape)
          for (const [x, y] of neighbors(a, b))
            if (!own.has(x + ',' + y) && grid[x][y] !== null) banned.add(groups.get(grid[x][y]).color);
        const options = PALETTE.filter((col) => !banned.has(col));
        if (!options.length) continue;
        const id = nextId++;
        groups.set(id, { color: options[Math.floor(Math.random() * options.length)], cells: shape });
        for (const [a, b] of shape) grid[a][b] = id;
      }
    }

    // ----- Arrastre -----
    let drag = null;   // { id, sx, sy, axis, off, min, max }
    let snap = null;   // animación al soltar: { id, axis, from, to, t }
    let pulse = null;  // { id, t } destello al unir

    const canShift = (id, axis, k) => {
      for (const [r, c] of groups.get(id).cells) {
        const nr = axis === 'v' ? r + k : r, nc = axis === 'h' ? c + k : c;
        if (!inside(nr, nc)) return false;
        const o = grid[nr][nc];
        if (o !== null && o !== id) return false;
      }
      return true;
    };
    // Hasta dónde puede llegar el bloque sin atravesar nada (en casillas)
    const range = (id, axis) => {
      let min = 0, max = 0;
      while (canShift(id, axis, max + 1)) max++;
      while (canShift(id, axis, min - 1)) min--;
      return [min, max];
    };

    const local = (e) => {
      const r = cv.getBoundingClientRect();
      return { x: e.clientX - r.left - PAD, y: e.clientY - r.top - PAD };
    };

    const onDown = (e) => {
      if (over || snap) return;
      e.preventDefault();
      const p = local(e);
      const r = Math.floor(p.y / S), c = Math.floor(p.x / S);
      if (!inside(r, c) || grid[r][c] === null) return;
      if (points <= 0) return;
      cv.setPointerCapture(e.pointerId);
      drag = { id: grid[r][c], sx: p.x, sy: p.y, axis: null, off: 0, min: 0, max: 0 };
    };

    const onMove = (e) => {
      if (!drag) return;
      const p = local(e);
      const dx = (p.x - drag.sx) / S, dy = (p.y - drag.sy) / S;
      // El eje se decide por la dirección dominante; si vuelves cerca del origen puedes cambiarlo.
      const want = Math.abs(dx) >= Math.abs(dy) ? 'h' : 'v';
      if (!drag.axis && Math.max(Math.abs(dx), Math.abs(dy)) > 0.12) setAxis(want);
      else if (drag.axis && drag.axis !== want && Math.abs(drag.off) < 0.3 && Math.max(Math.abs(dx), Math.abs(dy)) > 0.12) setAxis(want);
      if (!drag.axis) return;
      const raw = drag.axis === 'h' ? dx : dy;
      drag.off = Math.max(drag.min, Math.min(drag.max, raw));
    };
    const setAxis = (axis) => {
      drag.axis = axis;
      [drag.min, drag.max] = range(drag.id, axis);
    };

    const onUp = () => {
      if (!drag) return;
      const d = drag;
      drag = null;
      if (!d.axis) return;
      const k = Math.max(d.min, Math.min(d.max, Math.round(d.off)));
      snap = { id: d.id, axis: d.axis, from: d.off, to: k, t: 0 };
    };

    const commitMove = (id, axis, k) => {
      if (k === 0) return;
      const g = groups.get(id);
      for (const [r, c] of g.cells) grid[r][c] = null;
      g.cells = g.cells.map(([r, c]) => (axis === 'v' ? [r + k, c] : [r, c + k]));
      for (const [r, c] of g.cells) grid[r][c] = id;
      points -= 1;
      moves++;
      mergeAround(id);
      api.setScore(points);
      if (points <= 0) finish('Te has quedado sin puntos');
    };

    // Une el grupo con todos los grupos del mismo color que toque (por cualquier lado).
    const mergeAround = (id) => {
      const g = groups.get(id);
      const touching = new Set();
      for (const [r, c] of g.cells)
        for (const [a, b] of neighbors(r, c)) {
          const o = grid[a][b];
          if (o !== null && o !== id && groups.get(o).color === g.color) touching.add(o);
        }
      if (!touching.size) return;
      for (const o of touching) {
        const og = groups.get(o);
        for (const [r, c] of og.cells) grid[r][c] = id;
        g.cells.push(...og.cells);
        groups.delete(o);
      }
      const size = g.cells.length;
      points += pointsFor(size);
      best = Math.max(best, size);
      pulse = { id, t: 0 };
    };

    const finish = (reason) => {
      if (over) return;
      over = true;
      drag = null;
      const txt = `${moves} movimientos · bloque más grande: ${best}`;
      api.end(points, reason ? `${reason} · ${txt}` : txt);
    };
    wrap.querySelector('.bq-end').onclick = () => finish();

    cv.addEventListener('pointerdown', onDown);
    cv.addEventListener('pointermove', onMove);
    cv.addEventListener('pointerup', onUp);
    cv.addEventListener('pointercancel', onUp);

    // ----- Dibujo -----
    function drawGroup(g, ox, oy, scale) {
      const m = S * 0.06, rad = S * 0.12;
      const set = new Set(g.cells.map(([r, c]) => r + ',' + c));
      const has = (r, c) => set.has(r + ',' + c);
      ctx.fillStyle = g.color;
      ctx.save();
      if (scale !== 1) {
        const cy = g.cells.reduce((s, [r]) => s + r + 0.5, 0) / g.cells.length * S + oy;
        const cx = g.cells.reduce((s, [, c]) => s + c + 0.5, 0) / g.cells.length * S + ox;
        ctx.translate(cx, cy); ctx.scale(scale, scale); ctx.translate(-cx, -cy);
      }
      for (const [r, c] of g.cells) {
        const x = c * S + ox, y = r * S + oy;
        Util.roundRect(ctx, x + m, y + m, S - 2 * m, S - 2 * m, rad);
        ctx.fill();
        if (has(r, c + 1)) ctx.fillRect(x + S - m - rad, y + m, 2 * (m + rad), S - 2 * m);
        if (has(r + 1, c)) ctx.fillRect(x + m, y + S - m - rad, S - 2 * m, 2 * (m + rad));
        if (has(r, c + 1) && has(r + 1, c) && has(r + 1, c + 1)) ctx.fillRect(x + S - m - 1, y + S - m - 1, 2 * m + 2, 2 * m + 2);
      }
      ctx.restore();
    }

    function draw(dt) {
      ctx.clearRect(0, 0, BW + PAD * 2, BH + PAD * 2);
      ctx.save();
      ctx.translate(PAD, PAD);
      // fondo y rejilla
      Util.roundRect(ctx, 0, 0, BW, BH, 12);
      ctx.fillStyle = BG; ctx.fill();
      ctx.save(); ctx.clip();
      ctx.strokeStyle = LINE; ctx.lineWidth = 1;
      for (let c = 1; c < COLS; c++) { ctx.beginPath(); ctx.moveTo(c * S + .5, 0); ctx.lineTo(c * S + .5, BH); ctx.stroke(); }
      for (let r = 1; r < ROWS; r++) { ctx.beginPath(); ctx.moveTo(0, r * S + .5); ctx.lineTo(BW, r * S + .5); ctx.stroke(); }
      ctx.restore();

      // animación de encaje al soltar
      if (snap) {
        snap.t += dt / 0.09;
        if (snap.t >= 1) {
          const s = snap; snap = null;
          commitMove(s.id, s.axis, s.to);
        }
      }
      if (pulse) { pulse.t += dt / 0.25; if (pulse.t >= 1) pulse = null; }

      const moving = drag && drag.axis ? drag : null;
      for (const [id, g] of groups) {
        if ((moving && moving.id === id) || (snap && snap.id === id)) continue;
        drawGroup(g, 0, 0, pulse && pulse.id === id ? 1 + Math.sin(pulse.t * Math.PI) * 0.06 : 1);
      }
      // bloque en movimiento, encima del resto
      const act = moving || snap;
      if (act) {
        const off = snap ? snap.from + (snap.to - snap.from) * Math.min(1, snap.t) : moving.off;
        const g = groups.get(act.id);
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
        drawGroup(g, act.axis === 'h' ? off * S : 0, act.axis === 'v' ? off * S : 0, 1);
        ctx.restore();
      }

      ctx.strokeStyle = LINE; ctx.lineWidth = 1.5;
      Util.roundRect(ctx, 0, 0, BW, BH, 12); ctx.stroke();
      ctx.restore();
    }

    generate();
    api.setScore(points);
    const stopLoop = Util.loop(draw);

    return {
      destroy() {
        stopLoop();
      },
    };
  },
});
