/* Teclas — filas con una ficha negra que bajan; tócalas de abajo a arriba. */
App.register({
  id: 'piano',
  name: 'Piano Teretiles',
  icon: ICONS.piano,
  colors: ['#4b4f6b', '#1d1f2e'],
  tiers: [15, 40, 70],   // teclas: muy mal < 15 ≤ regular < 40 ≤ casi bien < 70 ≤ bien
  howto: { big: 'Toca las fichas negras', lines: ['De abajo hacia arriba, sin dejar escapar ninguna', 'Si tocas una blanca o se te escapa una negra, pierdes'] },

  start(api) {
    const { cv, ctx, W, H, toLocal } = Util.canvas(api.stage);
    const COLS = 4;
    const rowH = H / 4;
    const colW = W / COLS;

    // Melodía (Himno a la alegría, dominio público) que suena al tocar cada tecla.
    const MELODY = [64,64,65,67,67,65,64,62,60,60,62,64,64,62,62, 64,64,65,67,67,65,64,62,60,60,62,64,62,60,60,
      62,62,64,60,62,64,65,64,60,62,64,65,64,62,60,62,55, 64,64,65,67,67,65,64,62,60,60,62,64,62,60,60];
    let audio = null;
    const note = (midi) => {
      try {
        audio = audio || new (window.AudioContext || window.webkitAudioContext)();
        const t = audio.currentTime;
        const f = 440 * Math.pow(2, (midi - 69) / 12);
        const g = audio.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.6);
        g.connect(audio.destination);
        for (const [type, mult, vol] of [['triangle', 1, 1], ['sine', 2, 0.3]]) {
          const o = audio.createOscillator();
          const og = audio.createGain();
          o.type = type; o.frequency.value = f * mult; og.gain.value = vol;
          o.connect(og); og.connect(g);
          o.start(t); o.stop(t + 0.65);
        }
      } catch (e) { /* sin audio, no pasa nada */ }
    };

    // rows[n] = { col, hit }. La fila n ocupa de y = H-(n+1)*rowH+scroll a y = H-n*rowH+scroll.
    const rows = [];
    let lastCol = -1;
    const ensureRows = (n) => {
      while (rows.length <= n) {
        let c;
        do { c = Math.floor(Math.random() * COLS); } while (c === lastCol && Math.random() < 0.7);
        lastCol = c;
        rows.push({ col: c, hit: false, t: 0 });
      }
    };

    let scroll = -rowH;    // deja la franja inferior vacía al empezar
    let next = 0;          // índice de la siguiente fila que hay que tocar
    let score = 0;
    let started = false, dead = false;
    let fail = null;       // { col, n } celda marcada en rojo
    let flash = 0;

    const rowTop = (n) => H - (n + 1) * rowH + scroll;

    const lose = (col, n) => {
      dead = true;
      fail = { col, n };
      api.end(score, score === 1 ? '1 tecla' : score + ' teclas');
    };

    const onDown = (e) => {
      if (dead) return;
      e.preventDefault();
      const p = toLocal(e);
      const col = Math.min(COLS - 1, Math.max(0, Math.floor(p.x / colW)));
      const n = Math.floor((H + scroll - p.y) / rowH);
      const row = rows[n];
      if (n === next && row && row.col === col) {
        row.hit = true; row.t = 0;
        note(MELODY[score % MELODY.length]);
        score++; next++;
        started = true;
        api.setScore(score);
      } else if (row && row.col === col) {
        // ficha negra fuera de orden o ya tocada: se ignora
      } else {
        lose(col, n);
      }
    };
    cv.addEventListener('pointerdown', onDown);

    let missAnim = 0;
    const stopLoop = Util.loop((dt) => {
      if (started && !dead) {
        const rowsPerSec = Math.min(10, 2.6 + score * 0.045);
        scroll += rowsPerSec * rowH * dt;
        // ¿Se ha escapado la siguiente ficha negra por abajo?
        if (rowTop(next) > H - rowH * 0.15) {
          missAnim = rowH * 1.2;
          lose(rows[next].col, next);
        }
      }
      // Al fallar por escape, sube un poco la vista para enseñar la ficha perdida.
      if (dead && missAnim > 0) {
        const s = Math.min(missAnim, rowH * 6 * dt);
        scroll -= s; missAnim -= s;
      }
      if (dead) flash += dt;
      for (const r of rows) if (r.hit) r.t += dt;
      draw();
    });

    function draw() {
      ctx.fillStyle = '#fbfaff';
      ctx.fillRect(0, 0, W, H);
      const first = Math.max(0, Math.floor(scroll / rowH) - 1);
      const last = first + 7;
      ensureRows(last);
      for (let n = first; n <= last; n++) {
        const y = rowTop(n);
        if (y > H || y + rowH < 0) continue;
        const r = rows[n];
        const x = r.col * colW;
        if (r.hit) {
          const a = Math.min(1, r.t * 4);
          ctx.fillStyle = `rgba(${Math.round(40 + 160 * a)},${Math.round(40 + 160 * a)},${Math.round(60 + 170 * a)},1)`;
        } else {
          ctx.fillStyle = '#16131f';
        }
        ctx.fillRect(x + 1, y + 1, colW - 2, rowH - 2);
        if (n === 0 && !started) {
          ctx.fillStyle = '#fff';
          ctx.font = `${Math.round(colW * 0.2)}px 'Peace Sans', sans-serif`;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('EMPIEZA', x + colW / 2, y + rowH / 2);
        }
      }
      if (fail) {
        const y = rowTop(fail.n);
        const on = Math.floor(flash * 6) % 2 === 0 || flash > 1.2;
        ctx.fillStyle = on ? '#ff4d6d' : 'rgba(255,77,109,.35)';
        ctx.fillRect(fail.col * colW + 1, y + 1, colW - 2, rowH - 2);
      }
      ctx.strokeStyle = 'rgba(0,0,0,.12)';
      ctx.lineWidth = 1;
      for (let c = 1; c < COLS; c++) {
        ctx.beginPath(); ctx.moveTo(c * colW, 0); ctx.lineTo(c * colW, H); ctx.stroke();
      }
    }

    return {
      destroy() {
        stopLoop();
        cv.removeEventListener('pointerdown', onDown);
        if (audio) audio.close().catch(() => {});
      },
    };
  },
});
