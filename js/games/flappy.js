/* Aleteo — toca para volar y esquiva el material de laboratorio:
   probetas, pipetas y matraces (vacíos, todos de cristal). */
App.register({
  id: 'flappy',
  name: 'Flappy Lab',
  icon: ICONS.flappy,
  colors: ['#36c2ff', '#2a6cf0'],
  tiers: [3, 10, 20],   // obstáculos: muy mal < 3 ≤ regular < 10 ≤ casi bien < 20 ≤ bien
  howto: { big: 'Toca para volar', lines: ['Esquiva probetas, pipetas y matraces', 'Si chocas con el cristal o con la mesa, pierdes'] },

  start(api) {
    const W = 360, H = 640, GROUND = 86, GY = H - GROUND;
    const { cv, ctx } = Util.canvas(api.stage, W, H);
    const padTop = Math.max(0, (api.stage.clientHeight - parseFloat(cv.style.height)) / 2);
    cv.style.marginTop = padTop + 'px';

    const SKY = '#3d9be9';
    const BENCH_TOP = '#34424d', BENCH = '#e4ebef';
    // las franjas sobrantes arriba/abajo toman el color del cielo y de la mesa
    api.stage.style.background = `linear-gradient(${SKY} 50%, ${BENCH} 50%)`;

    // Física más suave y huecos más generosos (ajustado con simulación)
    const GRAVITY = 1250, FLAP = -390, MAX_FALL = 560;
    const OW = 66, GAP = 205, EVERY = 1.75;
    const MAX_STEP = 140;             // cuánto puede cambiar de altura un hueco respecto al anterior
    const SIZE = 46, HIT_R = 13;
    let speed = 140;                  // sube poco a poco con los puntos
    // Todo el material del mismo color: cristal blanco
    const GLASS = 'rgba(255, 255, 255, .32)', LINE = '#ffffff';

    const sprite = new Image();
    sprite.src = 'assets/player.png';

    const player = { x: 100, y: H * 0.42, vy: 0, rot: 0 };
    let obs = [];
    let state = 'ready';       // ready | play | dead
    let score = 0, spawnT = 0, t = 0, scrollX = 0;
    const hint = Util.hint(api.stage, 'Toca para volar');

    const flap = (e) => {
      if (e) e.preventDefault();
      if (state === 'dead') return;
      if (state === 'ready') { state = 'play'; hint.remove(); }
      player.vy = FLAP;
    };
    const onKey = (e) => { if (e.code === 'Space' || e.code === 'ArrowUp') flap(e); };
    // Se puede tocar en cualquier parte de la pantalla de juego (también en las franjas)
    const stage = api.stage;
    stage.addEventListener('pointerdown', flap);
    window.addEventListener('keydown', onKey);

    const die = () => {
      if (state === 'dead') return;
      state = 'dead';
      api.end(score, score === 1 ? '1 obstáculo superado' : `${score} obstáculos superados`);
    };

    // ---------- Obstáculos ----------
    let lastGap = GY / 2;
    const spawn = () => {
      const lo = 80 + GAP / 2, hi = GY - 80 - GAP / 2;
      let gap = lo + Math.random() * (hi - lo);
      gap = Math.max(lastGap - MAX_STEP, Math.min(lastGap + MAX_STEP, gap));
      gap = Math.max(lo, Math.min(hi, gap));
      lastGap = gap;
      const topY = gap - GAP / 2, botY = gap + GAP / 2;
      let bottom = Math.random() < 0.5 ? 'probeta' : 'matraz';
      if (bottom === 'matraz' && GY - botY < 90) bottom = 'probeta';
      obs.push({ x: W + 10, topY, botY, passed: false, top: Math.random() < 0.55 ? 'pipeta' : 'probeta', bottom });
    };

    // Zonas de choque (rectángulos) que siguen la forma de cada instrumento
    const hitboxes = (o) => {
      const x = o.x, r = [];
      if (o.top === 'pipeta') {
        r.push([x + 22, 0, 22, o.topY]);
        r.push([x + 13, 0, 40, Math.min(52, o.topY * 0.45)]);
      } else {
        r.push([x + 4, 0, OW - 8, o.topY]);
      }
      if (o.bottom === 'probeta') {
        r.push([x + 4, o.botY, OW - 8, GY - o.botY]);
      } else {
        const body = Math.min(120, GY - o.botY - 30);
        const bodyTop = GY - body;
        r.push([x + 17, o.botY, 32, bodyTop - o.botY]);
        r.push([x + 12, bodyTop, OW - 24, body / 2]);
        r.push([x + 2, bodyTop + body / 2, OW - 4, body / 2]);
      }
      return r;
    };

    // Devuelve el punto de impacto y la zona de cristal golpeada (o null si no hay choque)
    const collides = (o) => {
      const r2 = HIT_R * HIT_R;
      for (const rect of hitboxes(o)) {
        const [x, y, w, h] = rect;
        const cx = Math.max(x, Math.min(player.x, x + w));
        const cy = Math.max(y, Math.min(player.y, y + h));
        if ((player.x - cx) ** 2 + (player.y - cy) ** 2 < r2) return { x: cx, y: cy, rect };
      }
      return null;
    };

    // ---------- Grietas al chocar ----------
    let crack = null;   // { x, y, rect, lines: [[[x,y],…],…], t }
    const shards = [];
    const makeCrack = (hit) => {
      const lines = [];
      const rays = 7 + Math.floor(Math.random() * 3);
      for (let i = 0; i < rays; i++) {
        const ang = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
        const len = 26 + Math.random() * 34;
        const pts = [[hit.x, hit.y]];
        let a = ang, px = hit.x, py = hit.y;
        const steps = 4 + Math.floor(Math.random() * 2);
        for (let s = 0; s < steps; s++) {
          a += (Math.random() - 0.5) * 0.7;
          px += Math.cos(a) * (len / steps); py += Math.sin(a) * (len / steps);
          pts.push([px, py]);
          // ramitas secundarias
          if (s === 1 && Math.random() < 0.6) {
            const b = a + (Math.random() < 0.5 ? 0.7 : -0.7);
            lines.push([[px, py], [px + Math.cos(b) * 12, py + Math.sin(b) * 12], [px + Math.cos(b + 0.3) * 20, py + Math.sin(b + 0.3) * 20]]);
          }
        }
        lines.push(pts);
      }
      // anillo irregular alrededor del impacto (efecto telaraña)
      const ring = [];
      const rr = 9 + Math.random() * 4;
      for (let i = 0; i <= 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const r = rr * (0.75 + Math.random() * 0.5);
        ring.push([hit.x + Math.cos(a) * r, hit.y + Math.sin(a) * r]);
      }
      lines.push(ring);
      crack = { ...hit, lines, t: 0 };
      // trocitos de cristal que saltan
      for (let i = 0; i < 8; i++) {
        const a = Math.random() * Math.PI * 2, v = 80 + Math.random() * 140;
        shards.push({ x: hit.x, y: hit.y, vx: Math.cos(a) * v - 60, vy: Math.sin(a) * v - 120, r: Math.random() * 6, s: 3 + Math.random() * 4, life: 1 });
      }
    };

    // ---------- Bucle ----------
    const stopLoop = Util.loop((dt) => {
      t += dt;
      if (state !== 'dead') scrollX += speed * dt;
      if (state === 'ready') {
        player.y = H * 0.42 + Math.sin(t * 4) * 8;
        player.rot = Math.sin(t * 2) * 0.08;
      } else {
        player.vy = Math.min(MAX_FALL, player.vy + GRAVITY * dt);
        player.y += player.vy * dt;
        player.rot = Math.max(-0.22, Math.min(0.6, player.vy / 1300));
        if (player.y < HIT_R) { player.y = HIT_R; player.vy = 0; }
        if (player.y > GY - HIT_R) { player.y = GY - HIT_R; die(); }
      }
      if (state === 'play') {
        spawnT -= dt;
        if (spawnT <= 0) { spawnT = EVERY; spawn(); }
        for (const o of obs) {
          o.x -= speed * dt;
          if (!o.passed && o.x + OW < player.x - HIT_R) {
            o.passed = true; score++; api.setScore(score);
            speed = Math.min(175, 140 + score * 1.2);
          }
          const hit = collides(o);
          if (hit && state === 'play') { makeCrack(hit); die(); }
        }
        obs = obs.filter((o) => o.x > -OW - 20);
      }
      draw(dt);
    });

    // ---------- Dibujo ----------
    function draw(dt) {
      ctx.fillStyle = SKY;
      ctx.fillRect(0, 0, W, GY);

      for (const o of obs) drawObstacle(o);
      drawCrack(dt);

      // mesa de laboratorio
      ctx.fillStyle = BENCH_TOP; ctx.fillRect(0, GY, W, 13);
      ctx.fillStyle = '#4a5a66'; ctx.fillRect(0, GY, W, 3);
      ctx.fillStyle = BENCH; ctx.fillRect(0, GY + 13, W, GROUND - 13);
      ctx.strokeStyle = '#c3ced5'; ctx.lineWidth = 2;
      const door = 72, doff = -(scrollX % door);
      for (let x = doff; x < W + door; x += door) {
        Util.roundRect(ctx, x + 5, GY + 21, door - 10, GROUND - 30, 6); ctx.stroke();
        ctx.fillStyle = '#9fb0bb'; ctx.fillRect(x + door / 2 - 9, GY + 30, 18, 4);
      }

      drawPlayer();
    }

    // Las grietas crecen desde el impacto y se recortan a la pieza de cristal golpeada
    function drawCrack(dt) {
      if (crack) {
        crack.t = Math.min(1, crack.t + dt / 0.28);
        const [rx, ry, rw, rh] = crack.rect;
        ctx.save();
        ctx.beginPath(); ctx.rect(rx - 3, ry - 3, rw + 6, rh + 6); ctx.clip();
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        const ease = 1 - Math.pow(1 - crack.t, 3);
        for (const pass of [['rgba(255,255,255,.9)', 3.2], ['#174a78', 1.6]]) {
          ctx.strokeStyle = pass[0]; ctx.lineWidth = pass[1];
          for (const pts of crack.lines) {
            const n = Math.max(1, Math.round((pts.length - 1) * ease));
            ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
            for (let i = 1; i <= n; i++) ctx.lineTo(pts[i][0], pts[i][1]);
            ctx.stroke();
          }
        }
        // destello en el punto del golpe
        ctx.fillStyle = `rgba(255,255,255,${0.9 * (1 - crack.t)})`;
        ctx.beginPath(); ctx.arc(crack.x, crack.y, 10 + 14 * crack.t, 0, 7); ctx.fill();
        ctx.restore();
      }
      for (const s of shards) {
        if (s.life <= 0) continue;
        s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += 8 * dt; s.life -= dt * 0.9;
        if (s.y > GY - 2) { s.y = GY - 2; s.vy *= -0.3; s.vx *= 0.6; }
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.translate(s.x, s.y); ctx.rotate(s.r);
        ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.strokeStyle = '#174a78'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(-s.s, -s.s * 0.6); ctx.lineTo(s.s, -s.s * 0.2); ctx.lineTo(-s.s * 0.2, s.s); ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.restore();
      }
    }

    function glass(path) {
      ctx.fillStyle = GLASS; path(); ctx.fill();
      ctx.strokeStyle = LINE; ctx.lineWidth = 2.5; path(); ctx.stroke();
    }
    function marks(y0, y1, right) {
      ctx.strokeStyle = LINE; ctx.lineWidth = 1.5;
      let i = 0;
      for (let y = y0 + 12; y < y1 - 8; y += 14, i++) {
        const len = i % 2 ? 6 : 11;
        ctx.beginPath(); ctx.moveTo(right - len, y); ctx.lineTo(right, y); ctx.stroke();
      }
    }
    function shine(x, y, h) {
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.fillRect(x, y, 4, h);
    }

    // Probeta (cilindro graduado). dir = 1 de pie sobre la mesa, -1 colgando del techo.
    function drawProbeta(x, yEdge, yBase, dir) {
      const top = Math.min(yEdge, yBase), bot = Math.max(yEdge, yBase);
      const bx = x + 9, bw = OW - 18;
      const footH = 10, lipH = 7;
      const bodyTop = dir === 1 ? top + lipH : top + footH;
      const bodyBot = dir === 1 ? bot - footH : bot - lipH;
      glass(() => { ctx.beginPath(); ctx.rect(bx, bodyTop, bw, bodyBot - bodyTop); });
      marks(bodyTop, bodyBot, bx + bw - 4);
      shine(bx + 7, bodyTop + 6, Math.max(0, bodyBot - bodyTop - 12));
      const lipY = dir === 1 ? top : bot - lipH;
      const footY = dir === 1 ? bot - footH : top;
      glass(() => { ctx.beginPath(); Util.roundRect(ctx, x + 4, lipY, OW - 8, lipH, 3); });
      glass(() => { ctx.beginPath(); Util.roundRect(ctx, x, footY, OW, footH, 4); });
    }

    // Pipeta colgando del techo, con pera arriba y punta afilada abajo.
    function drawPipeta(x, tipY) {
      const tx = x + 22, tw = 22;
      const bulbH = Math.min(52, tipY * 0.45);
      const taper = Math.min(26, tipY * 0.3);
      const tubeBot = tipY - taper;
      glass(() => {
        ctx.beginPath(); ctx.moveTo(tx, 0); ctx.lineTo(tx + tw, 0); ctx.lineTo(tx + tw, tubeBot);
        ctx.lineTo(tx + tw / 2 + 2, tipY); ctx.lineTo(tx + tw / 2 - 2, tipY); ctx.lineTo(tx, tubeBot); ctx.closePath();
      });
      marks(bulbH, tubeBot, tx + tw - 3);
      shine(tx + 5, bulbH + 4, Math.max(0, tubeBot - bulbH - 10));
      glass(() => { ctx.beginPath(); Util.roundRect(ctx, x + 13, -12, 40, bulbH + 12, 16); });
    }

    // Matraz Erlenmeyer de cuello largo, apoyado en la mesa.
    function drawMatraz(x, neckTop) {
      const body = Math.min(120, GY - neckTop - 30), bodyTop = GY - body;
      const nx = x + 21, nw = 24;
      glass(() => {
        ctx.beginPath();
        ctx.moveTo(nx, neckTop + 6); ctx.lineTo(nx, bodyTop);
        ctx.lineTo(x + 2, GY - 6); ctx.quadraticCurveTo(x + 2, GY, x + 8, GY);
        ctx.lineTo(x + OW - 8, GY); ctx.quadraticCurveTo(x + OW - 2, GY, x + OW - 2, GY - 6);
        ctx.lineTo(nx + nw, bodyTop); ctx.lineTo(nx + nw, neckTop + 6); ctx.closePath();
      });
      shine(nx + 5, neckTop + 12, Math.max(0, bodyTop - neckTop - 16));
      glass(() => { ctx.beginPath(); Util.roundRect(ctx, nx - 5, neckTop, nw + 10, 7, 3); });
    }

    function drawObstacle(o) {
      if (o.top === 'pipeta') drawPipeta(o.x, o.topY);
      else drawProbeta(o.x, o.topY, 0, -1);
      if (o.bottom === 'probeta') drawProbeta(o.x, o.botY, GY, 1);
      else drawMatraz(o.x, o.botY);
    }

    function drawPlayer() {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(player.rot);
      if (sprite.complete && sprite.naturalWidth) {
        ctx.drawImage(sprite, -SIZE / 2, -SIZE / 2, SIZE, SIZE);
      } else {
        ctx.fillStyle = '#a100ff';
        ctx.beginPath(); ctx.moveTo(-18, -20); ctx.lineTo(20, -3); ctx.lineTo(20, 5); ctx.lineTo(-18, 20); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
    }

    return {
      destroy() {
        stopLoop();
        api.stage.style.background = '';
        stage.removeEventListener('pointerdown', flap);
        window.removeEventListener('keydown', onKey);
      },
    };
  },
});
