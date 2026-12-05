/* Hilo — motor (sin DOM): generador con solución única, reglas de movimiento,
   validador y pistas.
   Reglas: un único camino que empieza en el 1, pasa por los números en orden,
   termina en el último número y recorre todas las casillas, sin diagonales y sin
   atravesar paredes. */
(function (root) {
  const C = root.LogicCore;
  // nums: números iniciales · walls: paredes iniciales · wallBias: probabilidad de afinar con pared
  // Después se quitan los números (y en difícil también las paredes) que sobran
  // manteniendo la solución única; extra: números de regalo que se devuelven en fácil
  const CONF = {
    facil:   { N: 5, nums: 6, walls: 0, wallBias: 0,    extra: 2, pruneWalls: false },
    medio:   { N: 6, nums: 6, walls: 2, wallBias: 0.3,  extra: 0, pruneWalls: false },
    dificil: { N: 7, nums: 5, walls: 3, wallBias: 0.35, extra: 0, pruneWalls: true },
  };
  const wkey = (a, b) => (a < b ? a * 1024 + b : b * 1024 + a);

  /* Camino hamiltoniano aleatorio: zigzag inicial + movimientos "backbite". */
  function hamPath(N, rand) {
    const L = N * N;
    let path = [];
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) path.push(r * N + (r % 2 ? N - 1 - c : c));
    const idx = new Int16Array(L);
    const reindex = () => path.forEach((cell, k) => { idx[cell] = k; });
    reindex();
    for (let it = 0; it < L * 40; it++) {
      if (rand() < 0.5) { path.reverse(); reindex(); }
      const tail = path[L - 1];
      const nbs = C.neighbors(tail, N, N).filter((n) => n !== path[L - 2]);
      if (!nbs.length) continue;
      const j = idx[C.pick(rand, nbs)];
      path = path.slice(0, j + 1).concat(path.slice(j + 1).reverse());
      reindex();
    }
    return path;
  }

  function adjacency(N, walls) {
    const L = N * N, nb = [];
    for (let i = 0; i < L; i++) nb.push(C.neighbors(i, N, N).filter((j) => !walls.has(wkey(i, j))));
    return nb;
  }

  /* Cuenta caminos válidos (hasta `limit`) y devuelve los primeros. */
  function solve(N, num, walls, limit) {
    const L = N * N;
    let K = 0, start = -1, end = -1;
    for (let i = 0; i < L; i++) if (num[i] > K) K = num[i];
    for (let i = 0; i < L; i++) { if (num[i] === 1) start = i; if (num[i] === K) end = i; }
    const nb = adjacency(N, walls);
    const vis = new Uint8Array(L), path = new Int16Array(L), seen = new Uint8Array(L), stack = new Int16Array(L);
    let count = 0, nodes = 0;
    const sols = [];
    const avail = (u, head) => {
      let k = 0;
      for (const w of nb[u]) if (!vis[w] || w === head) k++;
      return k;
    };
    // ¿Las casillas sin visitar siguen conectadas con la cabeza?
    const connected = (head, remaining) => {
      seen.fill(0);
      let sp = 0, n = 0;
      stack[sp++] = head; seen[head] = 1;
      while (sp) {
        const u = stack[--sp];
        for (const w of nb[u]) if (!vis[w] && !seen[w]) { seen[w] = 1; n++; stack[sp++] = w; }
      }
      return n === remaining;
    };
    const rec = (head, depth, next) => {
      if (++nodes > 2e6) { count = limit; return; }   // seguridad: se trata como "no única"
      if (depth === L) {
        if (head === end) { count++; if (sols.length < limit) sols.push(Array.from(path)); }
        return;
      }
      for (const w of nb[head]) {
        if (vis[w]) continue;
        if (num[w]) {
          if (num[w] !== next) continue;
          if (w === end && depth + 1 !== L) continue;
        }
        vis[w] = 1; path[depth] = w;
        let ok = true;
        if (depth + 1 < L) {
          for (const u of nb[head]) {
            if (vis[u]) continue;
            const a = avail(u, w);
            if (a === 0 || (a === 1 && u !== end)) { ok = false; break; }
          }
          if (ok && !connected(w, L - depth - 1)) ok = false;
        }
        if (ok) rec(w, depth + 1, num[w] ? next + 1 : next);
        vis[w] = 0;
        if (count >= limit) return;
      }
    };
    vis[start] = 1; path[0] = start;
    rec(start, 1, 2);
    return { count, sols };
  }

  function numbersFrom(idxs, path) {
    const num = new Int8Array(path.length);
    [...idxs].sort((a, b) => a - b).forEach((k, n) => { num[path[k]] = n + 1; });
    return num;
  }

  function generate(diff, rand) {
    const cf = CONF[diff] || CONF.medio, N = cf.N, L = N * N;
    for (let attempt = 0; attempt < 40; attempt++) {
      const path = hamPath(N, rand);
      const pos = new Int16Array(L);
      path.forEach((c, k) => { pos[c] = k; });
      const onPath = (a, b) => Math.abs(pos[a] - pos[b]) === 1;
      const idxs = new Set([0, L - 1]);
      while (idxs.size < cf.nums) idxs.add(1 + C.int(rand, L - 2));
      // Paredes iniciales: solo en bordes que la solución no usa
      const free = [];
      for (let i = 0; i < L; i++) for (const j of C.neighbors(i, N, N)) if (i < j && !onPath(i, j)) free.push(wkey(i, j));
      const walls = new Set(C.shuffle(rand, free).slice(0, cf.walls));

      let unique = false;
      for (let iter = 0; iter < 120; iter++) {
        const res = solve(N, numbersFrom(idxs, path), walls, 2);
        if (res.count === 1) { unique = true; break; }
        const alt = res.sols.find((s) => s.some((c, k) => c !== path[k]));
        if (!alt) break;
        if (rand() < cf.wallBias) {
          const cand = [];
          for (let k = 0; k + 1 < L; k++) if (!onPath(alt[k], alt[k + 1])) cand.push(wkey(alt[k], alt[k + 1]));
          if (cand.length) { walls.add(C.pick(rand, cand)); continue; }
        }
        let d = 0;
        while (alt[d] === path[d]) d++;
        let k = Math.min(L - 2, d + C.int(rand, 2));
        while (idxs.has(k) && k < L - 2) k++;
        if (idxs.has(k)) k = d;
        idxs.add(k);
      }
      if (!unique) continue;

      const removed = [];
      for (const k of C.shuffle(rand, [...idxs])) {
        if (k === 0 || k === L - 1) continue;
        idxs.delete(k);
        if (solve(N, numbersFrom(idxs, path), walls, 2).count !== 1) idxs.add(k); else removed.push(k);
      }
      if (cf.pruneWalls) {
        for (const w of C.shuffle(rand, [...walls])) {
          walls.delete(w);
          if (solve(N, numbersFrom(idxs, path), walls, 2).count !== 1) walls.add(w);
        }
      }
      // Añadir números nunca rompe la unicidad: en fácil se devuelven unos cuantos
      removed.slice(0, cf.extra).forEach((k) => idxs.add(k));
      const num = numbersFrom(idxs, path);
      return {
        N,
        nums: Array.from(num),
        K: idxs.size,
        walls: [...walls].map((w) => [Math.floor(w / 1024), w % 1024]),
        solution: path,
      };
    }
    throw new Error('Hilo: no se pudo generar un tablero');
  }

  /* ¿Puede el camino avanzar de su extremo a la casilla `to`? */
  function canStep(p, path, to, wallSet) {
    const { N, nums, K } = p;
    const head = path[path.length - 1];
    if (path.includes(to)) return { ok: false };
    const hr = (head / N) | 0, hc = head % N, tr = (to / N) | 0, tc = to % N;
    if (Math.abs(hr - tr) + Math.abs(hc - tc) !== 1) return { ok: false };
    if (wallSet.has(wkey(head, to))) return { ok: false, why: 'No se puede atravesar una pared' };
    if (nums[to]) {
      const reached = path.reduce((m, c) => (nums[c] ? Math.max(m, nums[c]) : m), 0);
      if (nums[to] !== reached + 1) return { ok: false, why: `Antes tienes que pasar por el ${reached + 1}` };
    }
    if (nums[head] === K) return { ok: false, why: 'El hilo ya ha llegado al final' };
    return { ok: true };
  }

  function wallSetOf(p) { return new Set(p.walls.map(([a, b]) => wkey(a, b))); }

  /* Comprueba un camino completo (por si acaso, todas las reglas). */
  function validate(p, path, wallSet) {
    const { N, nums, K } = p, L = N * N;
    let reached = 0, ok = path.length > 0 && nums[path[0]] === 1;
    const seen = new Set();
    for (let k = 0; k < path.length && ok; k++) {
      const c = path[k];
      if (seen.has(c)) ok = false;
      seen.add(c);
      if (nums[c]) { if (nums[c] !== reached + 1) ok = false; reached = nums[c]; }
      if (k > 0) {
        const a = path[k - 1];
        if (Math.abs(((a / N) | 0) - ((c / N) | 0)) + Math.abs((a % N) - (c % N)) !== 1 || wallSet.has(wkey(a, c))) ok = false;
      }
    }
    const atEnd = path.length > 0 && nums[path[path.length - 1]] === K;
    return { count: path.length, total: L, reached, atEnd, won: ok && path.length === L && atEnd && reached === K };
  }

  /* Pista: recorta hasta donde el camino coincide con la solución o avanza un tramo. */
  function hint(p, path) {
    const S = p.solution;
    let k = 0;
    while (k < path.length && path[k] === S[k]) k++;
    if (k < path.length) {
      return { type: 'cut', path: S.slice(0, Math.max(1, k)), text: 'He recortado el hilo hasta donde iba bien' };
    }
    if (k >= S.length) return null;
    return { type: 'extend', path: S.slice(0, Math.min(S.length, Math.max(1, k) + 3)), text: 'Sigue por aquí' };
  }

  root.HiloEngine = { CONF, generate, solve, canStep, validate, hint, wallSetOf, wkey };
})(typeof window !== 'undefined' ? window : globalThis);
