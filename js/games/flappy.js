/* Aleteo — toca para volar y esquiva el material de laboratorio:
   probetas, pipetas y matraces (vacíos, todos de cristal). */
App.register({
  id: 'flappy',
  name: 'Aleteo',
  icon: ICONS.flappy,
  desc: 'Esquiva el laboratorio',
  colors: ['#36c2ff', '#2a6cf0'],

  start(api) {
    const W = 360, H = 640, GROUND = 86, GY = H - GROUND;
    const { cv, ctx } = Util.canvas(api.stage, W, H);
    const padTop = Math.max(0, (api.stage.clientHeight - parseFloat(cv.style.height)) / 2);
    cv.style.marginTop = padTop + 'px';

    const SKY = '#3d9be9';
    const BENCH_TOP = '#34424d', BENCH = '#e4ebef';
    // las franjas sobrantes arriba/abajo toman el color del cielo y de la mesa
    api.stage.style.background = `linear-gradient(${SKY} 50%, ${BENCH} 50%)`;

    const GRAVITY = 1550, FLAP = -430, OW = 66, GAP = 168, SPEED = 155, EVERY = 1.45;
    const SIZE = 54, HIT_R = 16;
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
    cv.addEventListener('pointerdown', flap);
    window.addEventListener('keydown', onKey);

    const die = () => {
      if (state === 'dead') return;
      state = 'dead';
      api.end(score, score === 1 ? '1 obstáculo superado' : `${score} obstáculos superados`);
    };

    // ---------- Obstáculos ----------
    const spawn = () => {
      const margin = 80;
      const gap = margin + GAP / 2 + Math.random() * (GY - 2 * margin - GAP);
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

    const collides = (o) => {
      const r2 = HIT_R * HIT_R;
      return hitboxes(o).some(([x, y, w, h]) => {
        const cx = Math.max(x, Math.min(player.x, x + w));
        const cy = Math.max(y, Math.min(player.y, y + h));
        return (player.x - cx) ** 2 + (player.y - cy) ** 2 < r2;
      });
    };

    // ---------- Bucle ----------
    const stopLoop = Util.loop((dt) => {
      t += dt;
      if (state !== 'dead') scrollX += SPEED * dt;
      if (state === 'ready') {
        player.y = H * 0.42 + Math.sin(t * 4) * 8;
        player.rot = Math.sin(t * 2) * 0.08;
      } else {
        player.vy += GRAVITY * dt;
        player.y += player.vy * dt;
        player.rot = Math.max(-0.22, Math.min(0.6, player.vy / 1300));
        if (player.y < HIT_R) { player.y = HIT_R; player.vy = 0; }
        if (player.y > GY - HIT_R) { player.y = GY - HIT_R; die(); }
      }
      if (state === 'play') {
        spawnT -= dt;
        if (spawnT <= 0) { spawnT = EVERY; spawn(); }
        for (const o of obs) {
          o.x -= SPEED * dt;
          if (!o.passed && o.x + OW < player.x - HIT_R) { o.passed = true; score++; api.setScore(score); }
          if (collides(o)) die();
        }
        obs = obs.filter((o) => o.x > -OW - 20);
      }
      draw();
    });

    // ---------- Dibujo ----------
    function draw() {
      ctx.fillStyle = SKY;
      ctx.fillRect(0, 0, W, GY);

      for (const o of obs) drawObstacle(o);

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
        cv.removeEventListener('pointerdown', flap);
        window.removeEventListener('keydown', onKey);
      },
    };
  },
});
