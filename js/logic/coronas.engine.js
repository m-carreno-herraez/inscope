/* Coronas — motor (sin DOM): generador con solución única, validador y pistas.
   Reglas: una corona por fila, columna y región de color; dos coronas nunca se tocan,
   ni siquiera en diagonal.
   Estado del jugador: marks[i] = 0 vacía · 1 descartada (X) · 2 corona. */
(function (root) {
  const C = root.LogicCore;
  const SIZE = { facil: 7, medio: 8, dificil: 9 };
  const EMPTY = 0, CROSS = 1, QUEEN = 2;

  /* Cuenta soluciones (hasta `limit`) recorriendo fila a fila. */
  function solve(N, regions, limit) {
    const regMaxRow = new Int8Array(N).fill(-1);
    for (let i = 0; i < N * N; i++) {
      const g = regions[i], r = (i / N) | 0;
      if (r > regMaxRow[g]) regMaxRow[g] = r;
    }
    const colUsed = new Uint8Array(N), regUsed = new Uint8Array(N), pos = new Int8Array(N);
    let count = 0, first = null;
    const rec = (r) => {
      if (r === N) {
        count++;
        if (!first) first = Array.from(pos);
        return;
      }
      for (let c = 0; c < N && count < limit; c++) {
        if (colUsed[c]) continue;
        const g = regions[r * N + c];
        if (regUsed[g]) continue;
        if (r > 0 && Math.abs(pos[r - 1] - c) <= 1) continue;
        colUsed[c] = 1; regUsed[g] = 1; pos[r] = c;
        // Poda: una región sin filas por delante ya debería tener su corona
        let ok = true;
        for (let k = 0; k < N; k++) if (!regUsed[k] && regMaxRow[k] <= r) { ok = false; break; }
        if (ok) rec(r + 1);
        colUsed[c] = 0; regUsed[g] = 0;
      }
    };
    rec(0);
    return { count, solution: first };
  }

  /* Coloca N coronas al azar: una por fila y columna, sin tocarse. */
  function randomQueens(N, rand) {
    const pos = new Array(N), used = new Uint8Array(N);
    const rec = (r) => {
      if (r === N) return true;
      for (const c of C.shuffle(rand, C.range(N))) {
        if (used[c] || (r > 0 && Math.abs(pos[r - 1] - c) <= 1)) continue;
        used[c] = 1; pos[r] = c;
        if (rec(r + 1)) return true;
        used[c] = 0;
      }
      return false;
    };
    rec(0);
    return pos;
  }

  /* Hace crecer una región desde cada corona hasta cubrir el tablero (formas irregulares). */
  function growRegions(N, queens, rand) {
    const reg = new Int8Array(N * N).fill(-1);
    const front = [];
    queens.forEach((c, r) => {
      const i = r * N + c;
      reg[i] = r;
      for (const n of C.neighbors(i, N, N)) front.push([n, r]);
    });
    let left = N * N - N;
    while (left > 0) {
      const k = C.int(rand, front.length);
      const [i, g] = front[k];
      front[k] = front[front.length - 1];
      front.pop();
      if (reg[i] !== -1) continue;
      reg[i] = g; left--;
      for (const n of C.neighbors(i, N, N)) if (reg[n] === -1) front.push([n, g]);
    }
    return reg;
  }

  function regionConnected(N, reg, g, seed) {
    let size = 0;
    for (let i = 0; i < N * N; i++) if (reg[i] === g) size++;
    const seen = new Uint8Array(N * N), stack = [seed];
    seen[seed] = 1;
    let n = 0;
    while (stack.length) {
      const i = stack.pop();
      n++;
      for (const j of C.neighbors(i, N, N)) if (!seen[j] && reg[j] === g) { seen[j] = 1; stack.push(j); }
    }
    return n === size;
  }

  /* Retoca las fronteras entre regiones hasta que la solución sea única.
     La solución plantada siempre sigue siendo válida: cada región conserva su corona. */
  function makeUnique(N, queens, reg, rand) {
    const queenCell = queens.map((c, r) => r * N + c);
    const isQueen = new Uint8Array(N * N);
    queenCell.forEach((i) => { isQueen[i] = 1; });
    let cnt = solve(N, reg, 40).count;
    for (let it = 0; it < 600 && cnt > 1; it++) {
      const i = C.int(rand, N * N);
      if (isQueen[i]) continue;
      const g = reg[i];
      const opts = C.neighbors(i, N, N).map((n) => reg[n]).filter((h) => h !== g);
      if (!opts.length) continue;
      reg[i] = C.pick(rand, opts);
      if (!regionConnected(N, reg, g, queenCell[g])) { reg[i] = g; continue; }
      const nc = solve(N, reg, 40).count;
      if (nc <= cnt) cnt = nc; else reg[i] = g;
    }
    return cnt === 1;
  }

  function generate(diff, rand) {
    const N = SIZE[diff] || 8;
    for (let attempt = 0; attempt < 80; attempt++) {
      const queens = randomQueens(N, rand);
      const reg = growRegions(N, queens, rand);
      if (!makeUnique(N, queens, reg, rand)) continue;
      // Se renumeran las regiones para que el color no delate en qué fila va la corona
      const perm = C.shuffle(rand, C.range(N));
      const regions = Array.from(reg, (g) => perm[g]);
      return { N, regions, solution: queens.map((c, r) => r * N + c) };
    }
    throw new Error('Coronas: no se pudo generar un tablero');
  }

  /* Comprueba las reglas sobre lo colocado por el jugador. */
  function validate(p, marks) {
    const { N, regions } = p;
    const qs = [];
    for (let i = 0; i < N * N; i++) if (marks[i] === QUEEN) qs.push(i);
    const conflicts = new Set(), reasons = new Set();
    for (let a = 0; a < qs.length; a++)
      for (let b = a + 1; b < qs.length; b++) {
        const i = qs[a], j = qs[b];
        const ri = (i / N) | 0, ci = i % N, rj = (j / N) | 0, cj = j % N;
        let why = null;
        if (ri === rj) why = 'fila';
        else if (ci === cj) why = 'columna';
        else if (regions[i] === regions[j]) why = 'region';
        else if (Math.abs(ri - rj) <= 1 && Math.abs(ci - cj) <= 1) why = 'toque';
        if (why) { conflicts.add(i); conflicts.add(j); reasons.add(why); }
      }
    return { queens: qs.length, conflicts, reasons, won: qs.length === N && conflicts.size === 0 };
  }

  /* Casillas donde ya no puede ir una corona por culpa de las colocadas. */
  function blocked(p, marks) {
    const { N, regions } = p, out = new Uint8Array(N * N);
    for (let q = 0; q < N * N; q++) {
      if (marks[q] !== QUEEN) continue;
      const rq = (q / N) | 0, cq = q % N;
      for (let i = 0; i < N * N; i++) {
        if (i === q) continue;
        const r = (i / N) | 0, c = i % N;
        if (r === rq || c === cq || regions[i] === regions[q] || (Math.abs(r - rq) <= 1 && Math.abs(c - cq) <= 1)) out[i] = 1;
      }
    }
    return out;
  }

  /* Pista basada en la solución real: corrige errores o revela una corona. */
  function hint(p, marks) {
    const sol = new Set(p.solution);
    for (let i = 0; i < marks.length; i++)
      if (marks[i] === QUEEN && !sol.has(i)) return { type: 'wrong', cell: i, text: 'Esa corona no va ahí' };
    for (const i of p.solution)
      if (marks[i] === CROSS) return { type: 'wrongX', cell: i, text: 'Has descartado una casilla que sí lleva corona' };
    const blk = blocked(p, marks);
    let best = -1, bestFree = Infinity;
    for (const q of p.solution) {
      if (marks[q] === QUEEN) continue;
      const g = p.regions[q];
      let free = 0;
      for (let i = 0; i < marks.length; i++) if (p.regions[i] === g && marks[i] === EMPTY && !blk[i]) free++;
      if (free < bestFree) { best = q; bestFree = free; }
    }
    return best < 0 ? null : { type: 'place', cell: best, text: 'Aquí va una corona' };
  }

  root.CoronasEngine = { SIZE, EMPTY, CROSS, QUEEN, generate, solve, validate, blocked, hint };
})(typeof window !== 'undefined' ? window : globalThis);
