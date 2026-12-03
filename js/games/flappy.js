/* Aleteo — toca para volar y esquiva el material de laboratorio:
   probetas, pipetas y matraces. */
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
    // las franjas sobrantes arriba/abajo toman el color de la pared y de la mesa
    api.stage.style.background = 'linear-gradient(#eaf7f4 50%, #e4ebef 50%)';

    const GRAVITY = 1550, FLAP = -430, OW = 66, GAP = 168, SPEED = 155, EVERY = 1.45;
    const SIZE = 54, HIT_R = 16;
    const LIQUIDS = ['#3ddc97', '#ff6fb5', '#4dabf7', '#ffd43b', '#b36bff', '#ff8a3d'];
    const GLASS = 'rgba(226, 246, 255, .72)', GLASS_LINE = '#6f9fb0';

    const sprite = new Image();
    sprite.src = 'assets/player.png';

    const player = { x: 100, y: H * 0.42, vy: 0, rot: 0 };
    let obs = [];
    let state = 'ready';       // ready | play | dead
    let score = 0, spawnT = 0, t = 0, scrollX = 0;
    const hint = Util.hint(api.stage, 'Toca para volar');

    // Estanterías del fondo con siluetas de frascos (parallax lento)
    const shelfItems = [];
    for (let i = 0; i < 14; i++) shelfItems.push({ x: i * 52 + Math.random() * 20, shelf: i % 2, kind: i % 3, h: 22 + Math.random() * 18 });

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

    // ---------- Obstáculos: cada uno define su forma de choque (rectángulos) y su dibujo ----------
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const spawn = () => {
      const margin = 80;
      const gap = margin + GAP / 2 + Math.random() * (GY - 2 * margin - GAP);
      const topY = gap - GAP / 2, botY = gap + GAP / 2;
      let bottom = Math.random() < 0.5 ? 'probeta' : 'matraz';
      if (bottom === 'matraz' && GY - botY < 90) bottom = 'probeta';
      obs.push({
        x: W + 10, topY, botY, passed: false,
        top: Math.random() < 0.55 ? 'pipeta' : 'probeta',
        bottom,
        liqTop: pick(LIQUIDS), liqBot: pick(LIQUIDS),
        level: 0.35 + Math.random() * 0.35,
      });
    };

    const hitboxes = (o) => {
      const x = o.x, r = [];
      // arriba
      if (o.top === 'pipeta') {
        r.push([x + 22, 0, 22, o.topY]);
        r.push([x + 13, 0, 40, Math.min(52, o.topY * 0.45)]);
      } else {
        r.push([x + 4, 0, OW - 8, o.topY]);
      }
      // abajo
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
      // pared del laboratorio con azulejos
      const g = ctx.createLinearGradient(0, 0, 0, GY);
      g.addColorStop(0, '#eaf7f4'); g.addColorStop(1, '#d2ebe5');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, GY);
      ctx.strokeStyle = 'rgba(40, 90, 90, .06)'; ctx.lineWidth = 1;
      const tile = 40, off = -(scrollX * 0.15) % tile;
      for (let x = off; x < W; x += tile) { ctx.beginPath(); ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, GY); ctx.stroke(); }
      for (let y = tile; y < GY; y += tile) { ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(W, y + .5); ctx.stroke(); }

      // estanterías con frascos (siluetas)
      const shelfY = [170, 330];
      ctx.fillStyle = 'rgba(70, 120, 125, .16)';
      for (const y of shelfY) ctx.fillRect(0, y, W, 6);
      const loopW = 14 * 52;
      for (const it of shelfItems) {
        let x = ((it.x - scrollX * 0.25) % loopW + loopW) % loopW - 40;
        const y = shelfY[it.shelf];
        ctx.fillStyle = 'rgba(70, 120, 125, .14)';
        if (it.kind === 0) { ctx.fillRect(x, y - it.h, 14, it.h); ctx.fillRect(x - 2, y - it.h - 4, 18, 4); }
        else if (it.kind === 1) {
          ctx.beginPath(); ctx.moveTo(x + 5, y - it.h); ctx.lineTo(x + 11, y - it.h); ctx.lineTo(x + 11, y - it.h * 0.55);
          ctx.lineTo(x + 20, y); ctx.lineTo(x - 4, y); ctx.lineTo(x + 5, y - it.h * 0.55); ctx.closePath(); ctx.fill();
        } else { ctx.beginPath(); ctx.arc(x + 8, y - 11, 11, 0, 7); ctx.fill(); ctx.fillRect(x + 5, y - it.h - 6, 6, it.h - 10); }
      }

      for (const o of obs) drawObstacle(o);

      // mesa de laboratorio
      ctx.fillStyle = '#34424d'; ctx.fillRect(0, GY, W, 13);
      ctx.fillStyle = '#4a5a66'; ctx.fillRect(0, GY, W, 3);
      ctx.fillStyle = '#e4ebef'; ctx.fillRect(0, GY + 13, W, GROUND - 13);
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
      ctx.strokeStyle = GLASS_LINE; ctx.lineWidth = 2; path(); ctx.stroke();
    }
    function marks(x, y0, y1, right) {
      ctx.strokeStyle = 'rgba(70, 120, 140, .55)'; ctx.lineWidth = 1.5;
      let i = 0;
      for (let y = y0 + 12; y < y1 - 8; y += 14, i++) {
        const len = i % 2 ? 6 : 11;
        ctx.beginPath(); ctx.moveTo(right - len, y); ctx.lineTo(right, y); ctx.stroke();
      }
    }
    function shine(x, y, h) {
      ctx.fillStyle = 'rgba(255,255,255,.7)';
      ctx.fillRect(x, y, 4, h);
    }

    // Probeta (cilindro graduado). dir = 1 de pie sobre la mesa, -1 colgando del techo.
    function drawProbeta(x, yEdge, yBase, dir, liquid, level) {
      const top = Math.min(yEdge, yBase), bot = Math.max(yEdge, yBase);
      const bx = x + 9, bw = OW - 18;
      const footH = 10, lipH = 7;
      const bodyTop = dir === 1 ? top + lipH : top + footH;
      const bodyBot = dir === 1 ? bot - footH : bot - lipH;
      // líquido (solo en la de pie)
      if (dir === 1 && liquid) {
        const lh = (bodyBot - bodyTop) * level;
        ctx.fillStyle = liquid; ctx.globalAlpha = .8;
        ctx.fillRect(bx + 2, bodyBot - lh, bw - 4, lh);
        ctx.globalAlpha = 1;
        ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(bx + 2, bodyBot - lh, bw - 4, 3);
      }
      glass(() => { ctx.beginPath(); ctx.rect(bx, bodyTop, bw, bodyBot - bodyTop); });
      marks(x, bodyTop, bodyBot, bx + bw - 4);
      shine(bx + 7, bodyTop + 6, Math.max(0, bodyBot - bodyTop - 12));
      // boca y pie
      const lipY = dir === 1 ? top : bot - lipH;
      const footY = dir === 1 ? bot - footH : top;
      glass(() => { ctx.beginPath(); Util.roundRect(ctx, x + 4, lipY, OW - 8, lipH, 3); });
      ctx.fillStyle = '#5f8fa0';
      ctx.beginPath(); Util.roundRect(ctx, x, footY, OW, footH, 4); ctx.fill();
    }

    // Pipeta colgando del techo, con pera de goma arriba y punta afilada abajo.
    function drawPipeta(x, tipY, liquid) {
      const tx = x + 22, tw = 22;
      const bulbH = Math.min(52, tipY * 0.45);
      const taper = Math.min(26, tipY * 0.3);
      const tubeBot = tipY - taper;
      // líquido dentro del tubo
      ctx.fillStyle = liquid; ctx.globalAlpha = .75;
      ctx.beginPath(); ctx.moveTo(tx + 3, tubeBot - (tubeBot - bulbH) * 0.45); ctx.lineTo(tx + tw - 3, tubeBot - (tubeBot - bulbH) * 0.45);
      ctx.lineTo(tx + tw - 3, tubeBot); ctx.lineTo(tx + tw / 2 + 1, tipY - 3); ctx.lineTo(tx + tw / 2 - 1, tipY - 3); ctx.lineTo(tx + 3, tubeBot); ctx.fill();
      ctx.globalAlpha = 1;
      glass(() => {
        ctx.beginPath(); ctx.moveTo(tx, 0); ctx.lineTo(tx + tw, 0); ctx.lineTo(tx + tw, tubeBot);
        ctx.lineTo(tx + tw / 2 + 2, tipY); ctx.lineTo(tx + tw / 2 - 2, tipY); ctx.lineTo(tx, tubeBot); ctx.closePath();
      });
      marks(tx, bulbH, tubeBot, tx + tw - 3);
      shine(tx + 5, bulbH + 4, Math.max(0, tubeBot - bulbH - 10));
      // pera de goma
      ctx.fillStyle = '#e8414f';
      ctx.beginPath(); Util.roundRect(ctx, x + 13, -12, 40, bulbH + 12, 16); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(x + 20, 4, 5, Math.max(0, bulbH - 16));
      // gota en la punta
      const dropY = tipY + 4 + ((t * 40) % 18);
      ctx.fillStyle = liquid; ctx.globalAlpha = 1 - ((t * 40) % 18) / 18;
      ctx.beginPath(); ctx.arc(tx + tw / 2, dropY, 3, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // Matraz Erlenmeyer de cuello largo, apoyado en la mesa.
    function drawMatraz(x, neckTop, liquid, level) {
      const body = Math.min(120, GY - neckTop - 30), bodyTop = GY - body;
      const nx = x + 21, nw = 24;
      const shape = () => {
        ctx.beginPath();
        ctx.moveTo(nx, neckTop + 6); ctx.lineTo(nx, bodyTop);
        ctx.lineTo(x + 2, GY - 6); ctx.quadraticCurveTo(x + 2, GY, x + 8, GY);
        ctx.lineTo(x + OW - 8, GY); ctx.quadraticCurveTo(x + OW - 2, GY, x + OW - 2, GY - 6);
        ctx.lineTo(nx + nw, bodyTop); ctx.lineTo(nx + nw, neckTop + 6); ctx.closePath();
      };
      // líquido recortado a la forma del matraz
      ctx.save(); shape(); ctx.clip();
      ctx.fillStyle = liquid; ctx.globalAlpha = .8;
      const ly = GY - body * (0.3 + level * 0.6);
      ctx.fillRect(x, ly, OW, GY - ly);
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x, ly, OW, 3);
      // burbujas
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      for (let i = 0; i < 3; i++) {
        const by = GY - ((t * 30 + i * 23) % (GY - ly));
        ctx.beginPath(); ctx.arc(x + 22 + i * 10, by, 2.5, 0, 7); ctx.fill();
      }
      ctx.restore();
      glass(shape);
      shine(nx + 5, neckTop + 12, Math.max(0, bodyTop - neckTop - 16));
      // boca
      glass(() => { ctx.beginPath(); Util.roundRect(ctx, nx - 5, neckTop, nw + 10, 7, 3); });
    }

    function drawObstacle(o) {
      if (o.top === 'pipeta') drawPipeta(o.x, o.topY, o.liqTop);
      else drawProbeta(o.x, o.topY, 0, -1, null, 0);
      if (o.bottom === 'probeta') drawProbeta(o.x, o.botY, GY, 1, o.liqBot, o.level);
      else drawMatraz(o.x, o.botY, o.liqBot, o.level);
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
