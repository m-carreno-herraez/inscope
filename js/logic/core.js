/* Juegos de lógica — utilidades puras compartidas por los motores (sin DOM).
   Azar con semilla para que cada tablero sea reproducible durante su generación. */
(function (root) {
  // mulberry32: generador pseudoaleatorio pequeño y rápido
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const Core = {
    rng,
    seed: () => (Math.random() * 4294967296) >>> 0,
    int: (rand, n) => Math.floor(rand() * n),
    pick: (rand, arr) => arr[Math.floor(rand() * arr.length)],
    shuffle(rand, arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    range: (n) => Array.from({ length: n }, (_, i) => i),
    // Vecinos ortogonales de la casilla i en una cuadrícula de R filas x C columnas
    neighbors(i, R, C) {
      const r = (i / C) | 0, c = i % C, out = [];
      if (r > 0) out.push(i - C);
      if (r < R - 1) out.push(i + C);
      if (c > 0) out.push(i - 1);
      if (c < C - 1) out.push(i + 1);
      return out;
    },
    DIFFS: ['facil', 'medio', 'dificil'],
  };

  root.LogicCore = Core;
})(typeof window !== 'undefined' ? window : globalThis);
