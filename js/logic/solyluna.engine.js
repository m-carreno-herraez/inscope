/* Sol y Luna — motor (sin DOM): generador, solucionador lógico, validador y pistas.
   Reglas: cada fila y columna con tantos soles como lunas; nunca tres iguales seguidos;
   "=" entre dos casillas obliga al mismo símbolo y "×" a símbolos distintos.
   Valores: 0 vacía · 1 sol · 2 luna. Signos: { a, b, eq } con a y b casillas contiguas.
   Todos los tableros se pueden resolver solo con deducción (sin adivinar), luego su
   solución es única. */
(function (root) {
  const C = root.LogicCore;
  const SUN = 1, MOON = 2;
  const opp = (v) => 3 - v;
  const NAME = { 1: ['sol', 'soles'], 2: ['luna', 'lunas'] };
  // signs: signos dados de inicio · minGivens: mínimo de casillas reveladas · level: deducción exigida
  const CONF = {
    facil:   { N: 6, signs: 4,  minGivens: 12, level: 1 },
    medio:   { N: 6, signs: 6,  minGivens: 0,  level: 2 },
    dificil: { N: 8, signs: 10, minGivens: 0,  level: 2 },
  };

  const LINES = {};
  function linesOf(N) {
    if (LINES[N]) return LINES[N];
    const L = [];
    for (let r = 0; r < N; r++) L.push(C.range(N).map((c) => r * N + c));
    for (let c = 0; c < N; c++) L.push(C.range(N).map((r) => r * N + c));
    return (LINES[N] = L);
  }

  /* Tablero completo aleatorio que cumple las reglas. */
  function fullGrid(N, rand) {
    const g = new Uint8Array(N * N), half = N / 2;
    const rowCnt = new Uint8Array(N * 3), colCnt = new Uint8Array(N * 3);
    const rec = (i) => {
      if (i === N * N) return true;
      const r = (i / N) | 0, c = i % N;
      for (const v of rand() < 0.5 ? [SUN, MOON] : [MOON, SUN]) {
        if (rowCnt[r * 3 + v] >= half || colCnt[c * 3 + v] >= half) continue;
        if (c >= 2 && g[i - 1] === v && g[i - 2] === v) continue;
        if (r >= 2 && g[i - N] === v && g[i - 2 * N] === v) continue;
        g[i] = v; rowCnt[r * 3 + v]++; colCnt[c * 3 + v]++;
        if (rec(i + 1)) return true;
        g[i] = 0; rowCnt[r * 3 + v]--; colCnt[c * 3 + v]--;
      }
      return false;
    };
    rec(0);
    return g;
  }

  /* ¿Hay alguna regla rota en g? */
  function broken(N, g, signs) {
    const half = N / 2;
    for (const line of linesOf(N)) {
      let s = 0, m = 0;
      for (let k = 0; k < N; k++) {
        const v = g[line[k]];
        if (v === SUN) s++; else if (v === MOON) m++;
        if (k >= 2 && v && v === g[line[k - 1]] && v === g[line[k - 2]]) return true;
      }
      if (s > half || m > half) return true;
    }
    for (const sg of signs) {
      const a = g[sg.a], b = g[sg.b];
      if (a && b && (sg.eq ? a !== b : a === b)) return true;
    }
    return false;
  }

  /* Una pasada aplicando todas las reglas básicas. Devuelve -1 si hay contradicción,
     o el número de casillas deducidas. Modifica g. */
  function sweep(N, g, signs) {
    const half = N / 2;
    let changed = 0;
    const set = (i, v) => {
      if (g[i] === 0) { g[i] = v; changed++; return true; }
      return g[i] === v;
    };
    for (const sg of signs) {
      const a = g[sg.a], b = g[sg.b];
      if (a && !b) set(sg.b, sg.eq ? a : opp(a));
      else if (b && !a) set(sg.a, sg.eq ? b : opp(b));
    }
    for (const line of linesOf(N)) {
      for (let k = 0; k + 1 < N; k++) {
        const a = g[line[k]], b = g[line[k + 1]];
        if (a && a === b) {
          if (k > 0 && !set(line[k - 1], opp(a))) return -1;
          if (k + 2 < N && !set(line[k + 2], opp(a))) return -1;
        }
        if (k + 2 < N && a && !b && a === g[line[k + 2]]) set(line[k + 1], opp(a));
      }
      let s = 0, m = 0;
      for (const i of line) { if (g[i] === SUN) s++; else if (g[i] === MOON) m++; }
      if (s > half || m > half) return -1;
      if (s + m < N && (s === half || m === half)) {
        const v = s === half ? MOON : SUN;
        for (const i of line) if (!g[i]) g[i] = v, changed++;
      }
    }
    return changed;
  }

  /* Aplica reglas hasta que no se deduzca nada más: 'bad' | 'stuck' | 'solved'. */
  function propagate(N, g, signs) {
    for (;;) {
      const n = sweep(N, g, signs);
      if (n < 0 || broken(N, g, signs)) return 'bad';
      if (n === 0) break;
    }
    return g.indexOf(0) < 0 ? 'solved' : 'stuck';
  }

  /* Intenta resolver solo con deducción. level 1: reglas básicas;
     level 2: además "si pongo X aquí, se llega a una contradicción". */
  function logicSolve(N, start, signs, level) {
    const g = Uint8Array.from(start);
    for (;;) {
      const st = propagate(N, g, signs);
      if (st !== 'stuck') return st === 'solved' ? g : null;
      if (level < 2) return null;
      let progress = false;
      for (let i = 0; i < N * N && !progress; i++) {
        if (g[i]) continue;
        for (const v of [SUN, MOON]) {
          const t = Uint8Array.from(g);
          t[i] = v;
          if (propagate(N, t, signs) === 'bad') { g[i] = opp(v); progress = true; break; }
        }
      }
      if (!progress) return null;
    }
  }

  /* Cuenta soluciones por fuerza bruta (para comprobar unicidad en las pruebas). */
  function countSolutions(N, start, signs, limit = 2) {
    let count = 0;
    const rec = (g) => {
      const st = propagate(N, g, signs);
      if (st === 'bad') return;
      if (st === 'solved') { count++; return; }
      const i = g.indexOf(0);
      for (const v of [SUN, MOON]) {
        if (count >= limit) return;
        const t = Uint8Array.from(g);
        t[i] = v;
        rec(t);
      }
    };
    rec(Uint8Array.from(start));
    return count;
  }

  function generate(diff, rand) {
    const cf = CONF[diff] || CONF.medio, N = cf.N;
    const sol = fullGrid(N, rand);
    const edges = [];
    for (let i = 0; i < N * N; i++) {
      if (i % N < N - 1) edges.push([i, i + 1]);
      if (i < N * (N - 1)) edges.push([i, i + N]);
    }
    let signs = C.shuffle(rand, edges).slice(0, cf.signs).map(([a, b]) => ({ a, b, eq: sol[a] === sol[b] }));
    const givens = Uint8Array.from(sol);
    let count = N * N;
    const tryRemove = (level) => {
      for (const i of C.shuffle(rand, C.range(N * N))) {
        if (!givens[i] || count <= cf.minGivens) continue;
        const v = givens[i];
        givens[i] = 0;
        if (logicSolve(N, givens, signs, level)) count--; else givens[i] = v;
      }
    };
    tryRemove(1);
    if (cf.level >= 2) tryRemove(2);
    // Un signo entre dos casillas ya dadas no aporta nada
    signs = signs.filter((s) => !(givens[s.a] && givens[s.b]));
    return { N, givens: Array.from(givens), signs, solution: Array.from(sol) };
  }

  /* Validación en tiempo real de lo que ha puesto el jugador. */
  function validate(p, g) {
    const { N, signs } = p, half = N / 2, L = linesOf(N);
    const badCells = new Set(), badLines = new Set(), badSigns = new Set(), reasons = [];
    const counts = L.map(() => [0, 0]);
    L.forEach((line, li) => {
      for (let k = 0; k < N; k++) {
        const v = g[line[k]];
        if (v) counts[li][v - 1]++;
        if (k >= 2 && v && v === g[line[k - 1]] && v === g[line[k - 2]]) {
          badCells.add(line[k]); badCells.add(line[k - 1]); badCells.add(line[k - 2]);
          reasons.push(`Tres ${NAME[v][1]} seguid${v === SUN ? 'os' : 'as'}`);
        }
      }
      const [s, m] = counts[li];
      if (s > half || m > half) {
        badLines.add(li);
        reasons.push(`Demasiad${s > half ? 'os soles' : 'as lunas'} en una ${li < N ? 'fila' : 'columna'}`);
      }
    });
    signs.forEach((sg, k) => {
      const a = g[sg.a], b = g[sg.b];
      if (a && b && (sg.eq ? a !== b : a === b)) { badSigns.add(k); reasons.push(sg.eq ? 'Un signo = no se cumple' : 'Un signo × no se cumple'); }
    });
    let filled = 0;
    for (const v of g) if (v) filled++;
    const ok = !badCells.size && !badLines.size && !badSigns.size;
    return { filled, total: N * N, counts, badCells, badLines, badSigns, reasons, won: ok && filled === N * N };
  }

  /* Busca UNA deducción con su explicación (para las pistas). */
  function explain(N, g, signs) {
    const half = N / 2, L = linesOf(N);
    for (const sg of signs) {
      const a = g[sg.a], b = g[sg.b];
      if (a && !b) return { i: sg.b, v: sg.eq ? a : opp(a), why: sg.eq ? 'el signo = repite el símbolo' : 'el signo × cambia el símbolo' };
      if (b && !a) return { i: sg.a, v: sg.eq ? b : opp(b), why: sg.eq ? 'el signo = repite el símbolo' : 'el signo × cambia el símbolo' };
    }
    for (let li = 0; li < L.length; li++) {
      const line = L[li], kind = li < N ? 'fila' : 'columna';
      for (let k = 0; k + 1 < N; k++) {
        const a = g[line[k]], b = g[line[k + 1]];
        if (a && a === b) {
          const why = `no puede haber tres ${NAME[a][1]} seguid${a === SUN ? 'os' : 'as'}`;
          if (k > 0 && !g[line[k - 1]]) return { i: line[k - 1], v: opp(a), why };
          if (k + 2 < N && !g[line[k + 2]]) return { i: line[k + 2], v: opp(a), why };
        }
        if (k + 2 < N && a && !b && a === g[line[k + 2]])
          return { i: line[k + 1], v: opp(a), why: `entre dos ${NAME[a][1]} no cabe otr${a === SUN ? 'o' : 'a'}` };
      }
      let s = 0, m = 0;
      for (const i of line) { if (g[i] === SUN) s++; else if (g[i] === MOON) m++; }
      if (s + m < N && (s === half || m === half)) {
        const full = s === half ? SUN : MOON;
        return { i: line.find((i) => !g[i]), v: opp(full), why: `esta ${kind} ya tiene ${half} ${NAME[full][1]}` };
      }
    }
    return null;
  }

  /* Pista basada en la solución real. */
  function hint(p, g) {
    const { N, signs, givens, solution } = p;
    for (let i = 0; i < N * N; i++)
      if (!givens[i] && g[i] && g[i] !== solution[i]) return { type: 'wrong', cell: i, text: 'Esta casilla no es correcta' };
    const e = explain(N, Uint8Array.from(g), signs);
    if (e) return { type: 'place', cell: e.i, value: e.v, text: `${e.v === SUN ? 'Sol' : 'Luna'}: ${e.why}` };
    for (let i = 0; i < N * N; i++) {
      if (g[i]) continue;
      for (const v of [SUN, MOON]) {
        const t = Uint8Array.from(g);
        t[i] = v;
        if (propagate(N, t, signs) === 'bad')
          return { type: 'place', cell: i, value: opp(v), text: `${opp(v) === SUN ? 'Sol' : 'Luna'}: con ${v === SUN ? 'un sol' : 'una luna'} aquí no habría salida` };
      }
    }
    const i = g.findIndex((v) => !v);
    return i < 0 ? null : { type: 'place', cell: i, value: solution[i], text: 'Casilla revelada' };
  }

  root.SolLunaEngine = { CONF, SUN, MOON, generate, validate, hint, logicSolve, countSolutions, broken };
})(typeof window !== 'undefined' ? window : globalThis);
