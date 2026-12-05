/* Bloq — arrastra bloques en línea recta o en L (un giro) y junta los del mismo color.
   El tablero siempre tiene 12 casillas libres.
   Empiezas con 20 puntos. Cada movimiento cuesta 1 punto (da igual cuántas casillas, también en L).
   Al unir bloques del mismo color ganas puntos según el tamaño final del bloque:
   2 casillas → 1, 3 → 2, 4 → 8, 5 → 32, 6 → 128… (x4 a partir de 3).
   Tablero aleatorio en cada partida. "Terminar" cierra la partida. */
App.register({
  id: 'bloq',
  name: 'Bloq',
  icon: ICONS.bloq,
  colors: ['#ef6a5a', '#b31b1e'],
  tiers: [20, 30, 60],   // puntos: muy mal < 20 ≤ regular < 30 ≤ casi bien < 60 ≤ bien
  howto: { big: 'Arrastra los bloques', lines: ['Júntalos con otro del mismo color', 'Puedes moverlos en línea recta o en L', 'Cada movimiento cuesta 1 punto', 'Empiezas con 20 · «Terminar» cierra la partida'] },

  start(api) {
    const COLS = 6, ROWS = 8, START_POINTS = 20, EMPTY = 12;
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

    // Siempre EMPTY casillas libres (las demás llenas); se repite si el coloreado se atasca.
    function generate() {
      for (let tries = 0; tries < 500; tries++) if (tryGenerate()) return;
    }
    function tryGenerate() {
      grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
      groups = new Map();
      nextId = 1;
      const cells = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) cells.push([r, c]);
      const order = Util.shuffle(cells);
      const free = new Set(order.slice(0, EMPTY).map(([r, c]) => r + ',' + c));
      const taken = new Set();
      const shapes = [];
      for (const [r, c] of order.slice(EMPTY)) {
        if (taken.has(r + ',' + c)) continue;
        // forma: casilla suelta o barra de 2 (horizontal / vertical)
        let shape = [[r, c]];
        const roll = Math.random();
        const tryBar = (dr, dc) => {
          const a = r + dr, b = c + dc, k = a + ',' + b;
          return inside(a, b) && !free.has(k) && !taken.has(k) ? [[r, c], [a, b]] : null;
        };
        if (roll < 0.09) shape = tryBar(0, 1) || shape;
        else if (roll < 0.18) shape = tryBar(1, 0) || shape;
        shape.forEach(([a, b]) => taken.add(a + ',' + b));
        shapes.push(shape);
      }
      // color que no toque a otro bloque del mismo color
      for (const shape of Util.shuffle(shapes)) {
        const own = new Set(shape.map(([a, b]) => a + ',' + b));
        const banned = new Set();
        for (const [a, b] of shape)
          for (const [x, y] of neighbors(a, b))
            if (!own.has(x + ',' + y) && grid[x][y] !== null) banned.add(groups.get(grid[x][y]).color);
        const options = PALETTE.filter((col) => !banned.has(col));
        if (!options.length) return false;
        const id = nextId++;
        groups.set(id, { color: options[Math.floor(Math.random() * options.length)], cells: shape });
        for (const [a, b] of shape) grid[a][b] = id;
      }
      return true;
    }

    // ----- Arrastre -----
    // Un movimiento es un tramo recto o una L (dos tramos con un giro), sin atravesar nada.
    // drag: { id, sx, sy, a1, o1, r1, a2, k1, o2, r2 }  (a = eje 'h'/'v', o = desplazamiento, r = [min,max])
    let drag = null;
    let snap = null;   // animación al soltar: { id, from:[dr,dc], to:[dr,dc], t }
    let pulse = null;  // { id, t } destello al unir

    const vec = (axis, k) => (axis === 'v' ? [k, 0] : [0, k]);
    const other = (axis) => (axis === 'h' ? 'v' : 'h');
    const fits = (id, dr, dc) => {
      for (const [r, c] of groups.get(id).cells) {
        const nr = r + dr, nc = c + dc;
        if (!inside(nr, nc)) return false;
        const o = grid[nr][nc];
        if (o !== null && o !== id) return false;
      }
      return true;
    };
    // Hasta dónde puede llegar el bloque por un eje, partiendo de base [dr,dc]
    const range = (id, axis, base = [0, 0]) => {
      const ok = (k) => { const [a, b] = vec(axis, k); return fits(id, base[0] + a, base[1] + b); };
      let min = 0, max = 0;
      while (ok(max + 1)) max++;
      while (ok(min - 1)) min--;
      return [min, max];
    };
    const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));
    // Desplazamiento actual del bloque arrastrado, en casillas [dr, dc]
    const dragOffset = (d) => {
      if (!d.a1) return [0, 0];
      if (!d.a2) return vec(d.a1, d.o1);
      const [a, b] = vec(d.a1, d.k1), [x, y] = vec(d.a2, d.o2);
      return [a + x, b + y];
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
      drag = { id: grid[r][c], sx: p.x, sy: p.y, a1: null, o1: 0, r1: [0, 0], a2: null, k1: 0, o2: 0, r2: [0, 0] };
    };

    const onMove = (e) => {
      if (!drag) return;
      const d = drag;
      const p = local(e);
      const dx = (p.x - d.sx) / S, dy = (p.y - d.sy) / S;
      // Primer tramo: el eje lo decide la dirección dominante del dedo
      if (!d.a1) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 0.12) return;
        d.a1 = Math.abs(dx) >= Math.abs(dy) ? 'h' : 'v';
        d.r1 = range(d.id, d.a1);
      }
      const along = d.a1 === 'h' ? dx : dy, across = d.a1 === 'h' ? dy : dx;
      if (!d.a2) {
        d.o1 = clamp(along, d.r1);
        // Giro: si el dedo se aparta hacia el lado, el bloque encaja en la casilla y sigue por el otro eje
        if (Math.abs(across) > 0.35) {
          const k1 = clamp(Math.round(d.o1), d.r1);
          const r2 = range(d.id, other(d.a1), vec(d.a1, k1));
          if ((across > 0 && r2[1] > 0) || (across < 0 && r2[0] < 0)) {
            d.a2 = other(d.a1); d.k1 = k1; d.r2 = r2;
          }
        }
      }
      if (d.a2) {
        d.o2 = clamp(across, d.r2);
        // Si vuelves a la línea del primer tramo, puedes seguir deslizando por él
        if (Math.abs(across) < 0.2 && Math.abs(along - d.k1) > 0.4) { d.a2 = null; d.o2 = 0; d.o1 = clamp(along, d.r1); }
      }
    };

    const onUp = () => {
      if (!drag) return;
      const d = drag;
      drag = null;
      if (!d.a1) return;
      const from = dragOffset(d);
      const to = d.a2
        ? (([a, b], [x, y]) => [a + x, b + y])(vec(d.a1, d.k1), vec(d.a2, clamp(Math.round(d.o2), d.r2)))
        : vec(d.a1, clamp(Math.round(d.o1), d.r1));
      snap = { id: d.id, from, to, t: 0 };
    };

    const commitMove = (id, dr, dc) => {
      if (!dr && !dc) return;
      const g = groups.get(id);
      for (const [r, c] of g.cells) grid[r][c] = null;
      g.cells = g.cells.map(([r, c]) => [r + dr, c + dc]);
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
          commitMove(s.id, s.to[0], s.to[1]);
        }
      }
      if (pulse) { pulse.t += dt / 0.25; if (pulse.t >= 1) pulse = null; }

      const moving = drag && drag.a1 ? drag : null;
      for (const [id, g] of groups) {
        if ((moving && moving.id === id) || (snap && snap.id === id)) continue;
        drawGroup(g, 0, 0, pulse && pulse.id === id ? 1 + Math.sin(pulse.t * Math.PI) * 0.06 : 1);
      }
      // bloque en movimiento, encima del resto
      const act = moving || snap;
      if (act) {
        let off;
        if (snap) {
          const t = Math.min(1, snap.t);
          off = [0, 1].map((k) => snap.from[k] + (snap.to[k] - snap.from[k]) * t);
        } else off = dragOffset(moving);
        const g = groups.get(act.id);
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
        drawGroup(g, off[1] * S, off[0] * S, 1);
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
