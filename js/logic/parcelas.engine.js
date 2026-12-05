/* Parcelas — motor (sin DOM): generador con solución única, validador y pistas.
   Reglas: dividir la cuadrícula en piezas sin huecos ni solapes; cada pieza contiene
   exactamente una pista. Las piezas son rectángulos, salvo las de pista "libre",
   que pueden tener cualquier forma conectada.
   Pista: { cell, num, shape } · num = casillas (o null) ·
   shape = 'square' | 'tall' | 'wide' | 'free' | null (null = rectángulo cualquiera). */
(function (root) {
  const C = root.LogicCore;
  // maxArea: tamaño máximo de pieza · free: piezas libres · weaken: cuánto se recortan las pistas
  const CONF = {
    facil:   { N: 6, maxArea: 6, free: 1, freeMax: 5, weaken: 0,   mix: [0.55, 0.35, 0.10, 0] },
    medio:   { N: 7, maxArea: 8, free: 1, freeMax: 6, weaken: 0.6, mix: [0.25, 0.45, 0.30, 0] },
    dificil: { N: 8, maxArea: 9, free: 2, freeMax: 6, weaken: 1,   mix: [0.10, 0.40, 0.30, 0.20] },
  };
  const shapeOf = (h, w) => (h === w ? 'square' : h > w ? 'tall' : 'wide');

  function bbox(N, cells) {
    let r0 = N, c0 = N, r1 = -1, c1 = -1;
    for (const i of cells) {
      const r = (i / N) | 0, c = i % N;
      if (r < r0) r0 = r; if (r > r1) r1 = r;
      if (c < c0) c0 = c; if (c > c1) c1 = c;
    }
    return { r0, c0, h: r1 - r0 + 1, w: c1 - c0 + 1 };
  }
  const isRect = (N, cells) => { const b = bbox(N, cells); return b.h * b.w === cells.length; };
  function connected(N, cells) {
    const set = new Set(cells), seen = new Set([cells[0]]), stack = [cells[0]];
    while (stack.length) {
      const i = stack.pop();
      for (const j of C.neighbors(i, N, N)) if (set.has(j) && !seen.has(j)) { seen.add(j); stack.push(j); }
    }
    return seen.size === set.size;
  }

  /* Reparte el tablero en rectángulos (siempre desde la casilla libre más arriba a la izquierda). */
  function partition(N, maxArea, rand) {
    const own = new Int16Array(N * N).fill(-1), pieces = [];
    for (let i = 0; i < N * N; i++) {
      if (own[i] !== -1) continue;
      const r = (i / N) | 0, c = i % N;
      let maxW = 0;
      while (c + maxW < N && own[r * N + c + maxW] === -1) maxW++;
      const opts = [];
      for (let w = 1; w <= maxW; w++)
        for (let h = 1; r + h <= N && w * h <= maxArea; h++) {
          let free = true;
          for (let x = 0; x < w; x++) if (own[(r + h - 1) * N + c + x] !== -1) { free = false; break; }
          if (!free) break;
          const a = w * h;
          opts.push([h, w, a === 1 ? 0.12 : a === 2 ? 0.55 : a <= 4 ? 1.4 : 1]);
        }
      let x = rand() * opts.reduce((s, o) => s + o[2], 0), choice = opts[0];
      for (const o of opts) { x -= o[2]; if (x <= 0) { choice = o; break; } }
      const [h, w] = choice, cells = [];
      for (let y = 0; y < h; y++) for (let z = 0; z < w; z++) { const j = (r + y) * N + c + z; own[j] = pieces.length; cells.push(j); }
      pieces.push({ cells, free: false });
    }
    return pieces;
  }

  /* Une parejas de rectángulos vecinos en piezas de forma libre (no rectangulares). */
  function mergeFree(N, pieces, count, freeMax, rand) {
    for (let k = 0; k < count; k++) {
      const own = new Int16Array(N * N);
      pieces.forEach((p, idx) => p.cells.forEach((i) => { own[i] = idx; }));
      const pairs = new Map();
      for (let i = 0; i < N * N; i++)
        for (const j of [i + 1, i + N]) {
          if ((j === i + 1 && i % N === N - 1) || j >= N * N) continue;
          const a = own[i], b = own[j];
          if (a === b || pieces[a].free || pieces[b].free) continue;
          const size = pieces[a].cells.length + pieces[b].cells.length;
          if (size < 3 || size > freeMax) continue;
          if (isRect(N, pieces[a].cells.concat(pieces[b].cells))) continue;
          pairs.set(Math.min(a, b) * 1000 + Math.max(a, b), [a, b]);
        }
      if (!pairs.size) break;
      const [a, b] = C.pick(rand, [...pairs.values()]);
      pieces[a] = { cells: pieces[a].cells.concat(pieces[b].cells), free: true };
      pieces.splice(b, 1);
    }
    return pieces;
  }

  /* Polióminos conectados de `size` casillas que contienen `start` y evitan `blocked`. */
  function polys(N, start, size, blocked) {
    let level = new Map([[String(start), [start]]]);
    for (let s = 1; s < size; s++) {
      const next = new Map();
      for (const cells of level.values()) {
        const inSet = new Set(cells);
        for (const x of cells)
          for (const n of C.neighbors(x, N, N)) {
            if (inSet.has(n) || blocked[n]) continue;
            const nc = cells.concat(n).sort((a, b) => a - b), key = nc.join(',');
            if (!next.has(key)) next.set(key, nc);
          }
      }
      level = next;
    }
    return [...level.values()];
  }

  /* Todas las piezas posibles para la pista k. */
  function candidates(N, clues, k) {
    const cl = clues[k], blocked = new Uint8Array(N * N);
    clues.forEach((o, j) => { if (j !== k) blocked[o.cell] = 1; });
    if (cl.shape === 'free') return polys(N, cl.cell, cl.num, blocked);
    const r0 = (cl.cell / N) | 0, c0 = cl.cell % N, out = [];
    for (let top = 0; top <= r0; top++)
      for (let left = 0; left <= c0; left++)
        for (let h = r0 - top + 1; top + h <= N; h++)
          for (let w = c0 - left + 1; left + w <= N; w++) {
            if (cl.num && h * w !== cl.num) continue;
            if (cl.shape && shapeOf(h, w) !== cl.shape) continue;
            const cells = [];
            let ok = true;
            for (let y = top; y < top + h && ok; y++)
              for (let x = left; x < left + w; x++) {
                const i = y * N + x;
                if (blocked[i]) { ok = false; break; }
                cells.push(i);
              }
            if (ok) out.push(cells);
          }
    return out;
  }

  /* Cobertura exacta: cuenta soluciones (hasta `limit`). */
  function solve(N, clues, limit) {
    const cand = clues.map((_, k) => candidates(N, clues, k));
    const cellCands = Array.from({ length: N * N }, () => []);
    cand.forEach((list, k) => list.forEach((cells, j) => cells.forEach((i) => cellCands[i].push(k, j))));
    const cover = new Int16Array(N * N).fill(-1), used = new Uint8Array(clues.length), choice = new Int32Array(clues.length).fill(-1);
    let count = 0, nodes = 0;
    const sols = [];
    const fits = (cells) => { for (const x of cells) if (cover[x] !== -1) return false; return true; };
    const rec = (left) => {
      if (++nodes > 200000) { count = limit; return; }
      if (left === 0) { count++; if (sols.length < limit) sols.push(Array.from(choice)); return; }
      let bestOpts = null, bestN = Infinity;
      for (let i = 0; i < N * N; i++) {
        if (cover[i] !== -1) continue;
        const cc = cellCands[i], opts = [];
        for (let t = 0; t < cc.length; t += 2) {
          const k = cc[t], j = cc[t + 1];
          if (!used[k] && fits(cand[k][j])) { opts.push(k, j); if (opts.length / 2 >= bestN) break; }
        }
        if (opts.length / 2 < bestN) { bestN = opts.length / 2; bestOpts = opts; if (!bestN) return; }
      }
      for (let t = 0; t < bestOpts.length; t += 2) {
        const k = bestOpts[t], j = bestOpts[t + 1], cells = cand[k][j];
        for (const x of cells) cover[x] = k;
        used[k] = 1; choice[k] = j;
        rec(left - cells.length);
        for (const x of cells) cover[x] = -1;
        used[k] = 0; choice[k] = -1;
        if (count >= limit) return;
      }
    };
    rec(N * N);
    return { count, sols: sols.map((s) => s.map((j, k) => cand[k][j])) };
  }

  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

  /* Información completa de una pieza. */
  function fullInfo(N, piece) {
    if (piece.free) return { num: piece.cells.length, shape: 'free' };
    const b = bbox(N, piece.cells);
    return { num: piece.cells.length, shape: shapeOf(b.h, b.w) };
  }

  function generate(diff, rand) {
    const cf = CONF[diff] || CONF.medio, N = cf.N;
    for (let attempt = 0; attempt < 60; attempt++) {
      const pieces = mergeFree(N, partition(N, cf.maxArea, rand), cf.free, cf.freeMax, rand);
      const truth = pieces.map((p) => p.cells.slice().sort((a, b) => a - b));
      // Pista inicial según la dificultad: número+forma, número, forma o nada
      const clues = pieces.map((p) => {
        const full = fullInfo(N, p), cell = C.pick(rand, p.cells);
        if (p.free) return { cell, ...full };
        const [a, b, c] = cf.mix;
        const x = rand();
        if (x < a) return { cell, ...full };
        if (x < a + b) return { cell, num: full.num, shape: null };
        if (x < a + b + c) return { cell, num: null, shape: full.shape };
        return { cell, num: null, shape: null };
      });
      // Se refuerzan pistas hasta que la solución sea única
      let unique = false;
      for (let iter = 0; iter < 60; iter++) {
        const res = solve(N, clues, 2);
        if (res.count === 1) { unique = true; break; }
        const alt = res.sols.find((s) => s.some((cells, k) => !sameSet(cells, truth[k]))) || res.sols[0];
        const diffK = C.shuffle(rand, C.range(clues.length).filter((k) => !alt || !sameSet(alt[k], truth[k])));
        const k = diffK.find((j) => clues[j].num == null || clues[j].shape == null);
        if (k == null) break;
        const full = fullInfo(N, pieces[k]);
        if (clues[k].num == null) clues[k].num = full.num; else clues[k].shape = full.shape;
      }
      if (!unique) continue;
      // En medio/difícil se recortan pistas mientras siga habiendo una única solución
      if (cf.weaken > 0) {
        for (const k of C.shuffle(rand, C.range(clues.length))) {
          if (pieces[k].free || rand() > cf.weaken) continue;
          const cl = clues[k], tries = [];
          if (cl.num != null && cl.shape != null) tries.push({ shape: null }, { num: null });
          else if (diff === 'dificil' && (cl.num != null || cl.shape != null)) tries.push({ num: null, shape: null });
          for (const t of tries) {
            const backup = { num: cl.num, shape: cl.shape };
            Object.assign(cl, t);
            if (solve(N, clues, 2).count === 1) break;
            Object.assign(cl, backup);
          }
        }
      }
      return { N, clues, solution: truth };
    }
    throw new Error('Parcelas: no se pudo generar un tablero');
  }

  /* ¿Cumple la pieza su pista? */
  function checkPiece(p, piece) {
    const { N } = p, cl = p.clues[piece.clue], n = piece.cells.length;
    if (cl.num != null && n !== cl.num) return { ok: false, why: `La pieza del ${cl.num} tiene ${n} casilla${n === 1 ? '' : 's'}` };
    if (cl.shape === 'free') return connected(N, piece.cells) ? { ok: true } : { ok: false, why: 'Una pieza debe estar unida por los lados' };
    if (!isRect(N, piece.cells)) return { ok: false, why: 'Esta pieza debe ser un rectángulo' };
    const b = bbox(N, piece.cells);
    if (cl.shape && shapeOf(b.h, b.w) !== cl.shape) {
      const t = { square: 'cuadrada', tall: 'vertical', wide: 'horizontal' }[cl.shape];
      return { ok: false, why: `Esta pieza debe ser ${t}` };
    }
    return { ok: true };
  }

  /* Validación del tablero completo. pieces: [{ clue, cells }]. */
  function validate(p, pieces) {
    const { N } = p, cover = new Int16Array(N * N).fill(-1);
    const bad = new Set();
    let overlap = false, why = '';
    pieces.forEach((pc, idx) => {
      for (const i of pc.cells) { if (cover[i] !== -1) overlap = true; cover[i] = idx; }
      const inside = p.clues.filter((cl) => pc.cells.includes(cl.cell)).length;
      const r = inside === 1 ? checkPiece(p, pc) : { ok: false, why: 'Cada pieza necesita exactamente una pista' };
      if (!r.ok) { bad.add(idx); if (!why) why = r.why; }
    });
    let covered = 0;
    for (const v of cover) if (v !== -1) covered++;
    return { covered, total: N * N, bad, why, won: !overlap && !bad.size && covered === N * N };
  }

  /* Pista: corrige una pieza equivocada o coloca una correcta. */
  function hint(p, pieces) {
    for (let idx = 0; idx < pieces.length; idx++)
      if (!sameSet(pieces[idx].cells, p.solution[pieces[idx].clue])) return { type: 'wrong', piece: idx, text: 'Esta pieza no es correcta' };
    const done = new Set(pieces.map((pc) => pc.clue));
    let best = -1, bestN = Infinity;
    p.clues.forEach((_, k) => {
      if (done.has(k)) return;
      const n = candidates(p.N, p.clues, k).length;
      if (n < bestN) { best = k; bestN = n; }
    });
    return best < 0 ? null : { type: 'place', clue: best, cells: p.solution[best].slice(), text: 'Pieza colocada' };
  }

  root.ParcelasEngine = { CONF, generate, solve, validate, checkPiece, hint, bbox, isRect, shapeOf };
})(typeof window !== 'undefined' ? window : globalThis);
