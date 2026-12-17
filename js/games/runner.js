/* Corre, Tere — Teresa huye de siete perseguidores, uno por nivel.
   · Toca la pantalla para coger velocidad (si dejas de tocar, la pierde).
   · Desliza hacia arriba para saltar y hacia abajo para agacharte.
   · Si te pillan, el perseguidor del nivel dice su frase. */
(function () {
  /* ====================================================================
     DATOS
     ==================================================================== */
  const LEVELS = [
    { id: 'gontxi',    name: 'Gontxi',            speed: 100, dist: 1600, theme: 0, say: 'eres to lenta' },
    { id: 'marta',     name: 'Marta Villalonga',  speed: 130, dist: 2000, theme: 1, say: 'que lenta bro' },
    { id: 'marisa',    name: 'Marisa',            speed: 160, dist: 2400, theme: 2, say: 'me echabas de menos?' },
    { id: 'ale',       name: 'Ale Vázquez',       speed: 190, dist: 2800, theme: 3, say: 'nos vemos en las talent' },
    { id: 'floquet',   name: 'Alexandre Floquet', speed: 220, dist: 3200, theme: 4, say: 'Despedida!' },
    { id: 'esperanza', name: 'Esperanza',         speed: 255, dist: 3400, theme: 5, say: 'ja ja' },
    { id: 'mercedes',  name: 'Mercedes Oblanca',  speed: 295, dist: 3600, theme: 6, say: 'el año que viene te quedas sin paleta' },
  ];

  // Muñecos 2D simples: solo peinado, colores y ropa
  const CAST = {
    teresa:    { skin: '#f1c7a5', hair: '#46281a', hs: 'shoulder', len: 21, top: 'blazer', tc: '#18181d', tee: '#ffffff', pants: '#18181d', shoes: '#f4f4f4' },
    gontxi:    { skin: '#e8b793', hair: '#2b1c14', hs: 'curly', top: 'shirt', tc: '#8fb8ea', pants: '#2e3a58', shoes: '#2a2a30', cig: true },
    marta:     { skin: '#f0c9aa', hair: '#a8805a', hs: 'long', len: 34, top: 'jacket', tc: '#1d2331', tee: '#2a2a33', pants: '#242a3a', shoes: '#25252b' },
    marisa:    { skin: '#efc3a2', hair: '#d6a23f', hs: 'bob', len: 12, glasses: true, top: 'tee', tc: '#1f6fd1', text: 'SANDOZ', pants: '#4d79b3', shoes: '#f4f4f4', wide: true },
    ale:       { skin: '#e6b58f', hair: '#241811', hs: 'short', top: 'suit', tc: '#1e2b57', tie: '#304f96', pants: '#1e2b57', shoes: '#1b1b1f' },
    floquet:   { skin: '#e2b08a', hair: '#3b3836', hs: 'short', stubble: true, top: 'suit', tc: '#232733', tie: '#78b0e6', pants: '#232733', shoes: '#1b1b1f' },
    esperanza: { skin: '#a96b45', hair: '#6b4226', hs: 'bun', top: 'smock', tc: '#3f7bd1', pants: '#2d3a52', shoes: '#f0f0f0', mop: true, gloves: '#f4d03f' },
    mercedes:  { skin: '#f1c8a8', hair: '#8d3a22', hs: 'long', len: 30, wavy: true, top: 'blazer', tc: '#f7f1e6', tee: '#3b2d3c', pants: '#e6dece', shoes: '#8a5a3b' },
  };

  /* ====================================================================
     UTILIDADES
     ==================================================================== */
  const FONT = "'Peace Sans', system-ui, sans-serif";
  const R = (i, k = 0) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  const TAU = Math.PI * 2;
  const shade = (hex, f) => {
    const n = parseInt(hex.slice(1), 16);
    return `rgb(${Math.round(((n >> 16) & 255) * f)},${Math.round(((n >> 8) & 255) * f)},${Math.round((n & 255) * f)})`;
  };
  const circle = (c, x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
  const grad = (c, y0, y1, a, b) => { const g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
  // Recorre baldosas que se desplazan con la distancia (parallax)
  function tiles(d, period, f, W, cb) {
    const sc = d * f, base = Math.floor(sc / period), off = sc - base * period;
    for (let i = -1; i * period - off < W + period; i++) cb(i * period - off, base + i);
  }

  /* ====================================================================
     PERSONAJES
     ==================================================================== */
  function limb(c, x0, y0, a0, l0, rel, l1, w, col) {
    const kx = x0 + Math.sin(a0) * l0, ky = y0 + Math.cos(a0) * l0;
    const a1 = a0 + rel;
    const ex = kx + Math.sin(a1) * l1, ey = ky + Math.cos(a1) * l1;
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = col; c.lineWidth = w;
    c.beginPath(); c.moveTo(x0, y0); c.lineTo(kx, ky); c.lineTo(ex, ey); c.stroke();
    return { ex, ey, a1 };
  }

  function hairBack(c, hx, hy, ch, flow, t) {
    const len = (ch.len || 20) * 0.95, N = 10, step = len / N;
    const wob = (s) => Math.sin(t * 11 - s * 6) * 0.2 * flow * s + (ch.wavy ? Math.sin(t * 3 - s * 4) * 0.1 : 0);
    const wide = ch.hs === 'bob' ? 12 : 15;
    let x = hx - 7, y = hy + 2;
    const L = [], R = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      // PI/2 = hacia abajo, PI = hacia atrás: con la velocidad la melena se levanta
      const ang = Math.PI / 2 + flow * (Math.PI / 2) * (0.5 + 0.5 * s) + wob(s);
      const w = wide * (0.9 + 0.25 * Math.sin(Math.min(1, s * 1.3) * Math.PI * 0.75)) * (s > 0.75 ? 1 + 0.22 * Math.sin(i * 2.6 + t * 8) : 1) * (1 - 0.4 * Math.max(0, (s - 0.8) / 0.2));
      const nx = -Math.sin(ang), ny = Math.cos(ang);
      L.push([x + (nx * w) / 2, y + (ny * w) / 2]); R.push([x - (nx * w) / 2, y - (ny * w) / 2]);
      x += Math.cos(ang) * step; y += Math.sin(ang) * step;
    }
    c.fillStyle = ch.hair; c.strokeStyle = ch.hair; c.lineWidth = 2; c.lineJoin = 'round';
    c.beginPath(); c.ellipse(hx - 5.5, hy - 0.5, 9.5, 12.8, 0, 0, TAU); c.fill();      // volumen tras la cabeza
    c.beginPath(); c.moveTo(L[0][0], L[0][1]);
    for (let i = 1; i <= N; i++) c.lineTo(L[i][0], L[i][1]);
    for (let i = N; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
    c.closePath(); c.fill(); c.stroke();
  }

  // Mechón de pelo suelto por delante, junto a la cara (cae sobre el hombro; con la velocidad se echa hacia atrás)
  function hairLock(c, hx, hy, ch, flow) {
    const Ln = (ch.len || 20) * 0.55 * (1 - 0.55 * flow), sw = flow * 9;
    c.fillStyle = ch.hair;
    c.beginPath();
    c.moveTo(hx + 4.5, hy - 9.6);
    c.quadraticCurveTo(hx - 8.5, hy - 8, hx - 8 - sw * 0.3, hy + 6);
    c.quadraticCurveTo(hx - 8.5 - sw, hy + 11 + Ln * 0.6, hx - 6 - sw, hy + 12 + Ln);
    c.quadraticCurveTo(hx - 1 - sw, hy + 15 + Ln, hx + 0.5 - sw * 0.8, hy + 9 + Ln * 0.65);
    c.quadraticCurveTo(hx + 3.8, hy + 0.5, hx + 4.5, hy - 9.6);
    c.closePath(); c.fill();
  }

  function hairCap(c, hx, hy, col, r, fringe) {
    c.fillStyle = col;
    c.beginPath();
    c.arc(hx, hy, r + 1.2, Math.PI * 0.92, Math.PI * 2.03);
    c.quadraticCurveTo(hx + r * 0.55, hy - r * fringe, hx - 2, hy - r * (fringe - 0.25));
    c.quadraticCurveTo(hx - r * 0.8, hy - r * 0.2, hx - r - 0.5, hy + 1);
    c.closePath(); c.fill();
  }

  function face(c, ch, hx, hy, mood, t) {
    if (!ch.len) { c.fillStyle = shade(ch.skin, 0.9); circle(c, hx - 3.5, hy + 1, 2.6); }   // oreja (tapada si el pelo es suelto)
    c.fillStyle = shade(ch.skin, 0.93); circle(c, hx + 11.2, hy + 1.8, 1.7);           // nariz
    if (ch.stubble) {
      c.save(); c.beginPath(); c.arc(hx, hy, 11.5, 0, TAU); c.clip();
      c.fillStyle = 'rgba(55,55,60,.28)'; c.beginPath(); c.ellipse(hx + 2, hy + 6, 9, 6.5, 0, 0, Math.PI); c.fill(); c.restore();
    }
    c.fillStyle = 'rgba(255,110,110,.26)'; circle(c, hx + 4, hy + 4.6, 2.5);           // mejilla
    c.fillStyle = '#2a1c1c';
    const blink = Math.sin(t * 2.3) > 0.985;
    if (mood === 'scared') { c.fillStyle = '#fff'; circle(c, hx + 6.3, hy - 1.6, 3); c.fillStyle = '#2a1c1c'; circle(c, hx + 7, hy - 1.6, 1.4); }
    else if (blink) c.fillRect(hx + 4.6, hy - 1.6, 3.4, 1.1);
    else circle(c, hx + 6.2, hy - 1.6, 1.7);
    c.strokeStyle = '#2a1c1c'; c.lineWidth = 1.2; c.lineCap = 'round';
    c.beginPath();                                                                      // ceja
    if (mood === 'mean') { c.moveTo(hx + 3.8, hy - 5.8); c.lineTo(hx + 8.4, hy - 4.4); }
    else { c.moveTo(hx + 4, hy - 4.6); c.lineTo(hx + 8.4, hy - 5); }
    c.stroke();
    c.beginPath();                                                                      // boca
    if (mood === 'scared') { c.fillStyle = '#7a2a2a'; c.ellipse(hx + 7, hy + 5.6, 2, 2.6, 0, 0, TAU); c.fill(); }
    else if (mood === 'mean') { c.arc(hx + 6.4, hy + 4, 3.4, 0.1 * Math.PI, 0.9 * Math.PI); c.stroke(); }
    else { c.arc(hx + 6.4, hy + 3.4, 3.2, 0.1 * Math.PI, 0.85 * Math.PI); c.stroke(); }
    if (ch.glasses) {
      c.strokeStyle = '#3a3a44'; c.lineWidth = 1.3; c.beginPath(); c.arc(hx + 6.4, hy - 1.4, 3.8, 0, TAU); c.stroke();
      c.beginPath(); c.moveTo(hx + 2.6, hy - 1.6); c.lineTo(hx - 3.5, hy - 1); c.stroke();
    }
  }

  function torso(c, ch) {
    const w = ch.wide ? 23 : 20;
    const body = ch.tc;
    c.fillStyle = body;
    if (ch.top === 'smock') {                                                           // bata azul
      c.beginPath(); c.moveTo(-w / 2, -33); c.lineTo(w / 2, -33); c.lineTo(w / 2 + 5, 24); c.lineTo(-w / 2 - 5, 24); c.closePath(); c.fill();
      c.fillStyle = shade(body, 0.8); c.fillRect(-w / 2 - 5, 21, w + 10, 3);
      c.fillStyle = '#fff'; for (let i = 0; i < 4; i++) circle(c, 5, -22 + i * 11, 1.4);
      c.fillStyle = shade(body, 0.85); Util.roundRect(c, -8, -9, 10, 9, 2); c.fill();
      return;
    }
    Util.roundRect(c, -w / 2, -33, w, 35, 7); c.fill();
    if (ch.top === 'blazer' || ch.top === 'jacket') {
      c.fillStyle = ch.tee;                                                             // camiseta bajo la chaqueta
      Util.roundRect(c, 1.5, -33, 7.5, 28, 3); c.fill();
      c.strokeStyle = shade(body, 0.7); c.lineWidth = 1.2; c.beginPath(); c.moveTo(1.2, -33); c.lineTo(0, -4); c.stroke();
    } else if (ch.top === 'suit') {
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(1.5, -33); c.lineTo(9, -33); c.lineTo(8, -8); c.lineTo(1.5, -8); c.closePath(); c.fill();
      c.fillStyle = ch.tie; c.beginPath(); c.moveTo(3.6, -32); c.lineTo(7, -32); c.lineTo(7.4, -12); c.lineTo(5.3, -7); c.lineTo(3.2, -12); c.closePath(); c.fill();
      c.strokeStyle = shade(body, 0.65); c.lineWidth = 1.2; c.beginPath(); c.moveTo(1.4, -33); c.lineTo(0.5, -4); c.stroke();
    } else if (ch.top === 'shirt') {
      c.fillStyle = '#fff'; c.beginPath(); c.moveTo(4, -34); c.lineTo(10, -33); c.lineTo(7, -28); c.closePath(); c.fill();
      c.strokeStyle = shade(body, 0.8); c.lineWidth = 1; c.beginPath(); c.moveTo(5, -30); c.lineTo(5, -4); c.stroke();
    }
  }

  // o: { pose, phase, speed, t, scale, mood, flow }
  function drawPerson(c, ch, x, y, o) {
    const pose = o.pose || 'run', t = o.t || 0, p = o.phase || 0, mood = o.mood || 'happy';
    const a = Math.min(1, (o.speed || 0) / 250);
    const sw = pose === 'run' ? Math.min(1, 0.18 + 0.82 * a) : 0;
    const flow = o.flow != null ? o.flow : pose === 'run' ? Math.min(1, a * 1.2) : pose === 'jump' ? 0.85 : pose === 'slide' ? 1 : 0;
    let lean = 0.05 + 0.17 * a, bob = 0, legs, arms;
    if (pose === 'run') {
      const L = (q) => [0.95 * sw * Math.sin(q), -(0.12 + 1.35 * sw * Math.max(0, Math.cos(q)))];
      const A = (q) => [-0.95 * sw * Math.sin(q), 0.9 + 0.5 * sw];
      legs = [L(p + Math.PI), L(p)]; arms = [A(p), A(p + Math.PI)];
      bob = -Math.abs(Math.sin(p)) * 3.6 * sw + (sw < 0.3 ? Math.sin(t * 6) * 1 : 0);
      if (sw < 0.3) lean = 0.04;
    } else if (pose === 'jump') {
      legs = [[-0.55, -0.9], [1.0, -1.3]]; arms = [[2.5, -0.25], [2.1, -0.3]]; lean = 0.05;
    } else if (pose === 'slide') {
      legs = [[0.05, 0.1], [0.28, 0.0]]; arms = [[-0.2, 0.5], [0.5, 0.2]]; lean = 0.0;
    } else if (pose === 'stumble') {
      legs = [[0.55, -0.7], [-0.45, -0.2]]; arms = [[-1.3, 0.4], [1.7, -0.3]]; lean = -0.28;
    } else if (pose === 'caught') {
      legs = [[0.1, -0.12], [-0.08, -0.05]]; arms = [[2.9, -0.15], [2.7, -0.2]]; lean = -0.04; bob = Math.sin(t * 14) * 1.2;
    } else {                                                                            // idle
      legs = [[0.04, -0.05], [-0.04, -0.03]]; arms = [[0.1, 0.35], [-0.08, 0.4]]; lean = 0.02; bob = Math.sin(t * 3) * 0.8;
    }

    c.save();
    c.translate(x, y);
    if (o.scale) c.scale(o.scale, o.scale);
    if (pose === 'slide') { c.translate(-2, -9); c.rotate(-1.22); c.translate(0, 44); }   // tumbada hacia atrás, pies por delante
    const hipY = -44 + bob;

    // piernas
    const pantsFar = shade(ch.pants, 0.74), shoeFar = shade(ch.shoes, 0.78);
    [[legs[0], pantsFar, shoeFar], [legs[1], ch.pants, ch.shoes]].forEach(([lg, pc, sc]) => {
      const e = limb(c, 0, hipY, lg[0], 21, lg[1], 22, 8.8, pc);
      c.fillStyle = sc; c.beginPath(); c.ellipse(e.ex + 3.6, e.ey + 1.2, 7.6, 3.9, 0, 0, TAU); c.fill();
    });

    // tronco, cabeza y brazos
    c.save();
    c.translate(0, hipY); c.rotate(lean);
    const sleeve = ch.top === 'tee' ? ch.tc : ch.top === 'smock' ? ch.tc : ch.tc;
    const farArm = limb(c, 0, -30, arms[0][0], 14, arms[0][1], 13, 6.2, shade(sleeve, 0.74));
    c.fillStyle = shade(ch.skin, 0.88); circle(c, farArm.ex + Math.sin(farArm.a1) * 2, farArm.ey + Math.cos(farArm.a1) * 2, 3.4);
    torso(c, ch);
    c.fillStyle = shade(ch.skin, 0.95); c.fillRect(-2.4, -38, 5, 8);                    // cuello
    const hx = 1.5, hy = -46.5;
    if (ch.hs === 'shoulder' || ch.hs === 'long' || ch.hs === 'bob') hairBack(c, hx, hy, ch, ch.hs === 'bob' ? flow * 0.25 : flow, t);
    c.fillStyle = ch.skin; circle(c, hx, hy, 11.5);
    face(c, ch, hx, hy, mood, t);
    // pelo delantero
    if (ch.len) { c.fillStyle = ch.hair; c.beginPath(); c.ellipse(hx - 6.4, hy + 1.5, 6.6, 11.4, 0, 0, TAU); c.fill(); }   // cubre la nuca y la oreja
    if (ch.hs === 'curly') {
      c.fillStyle = ch.hair;
      // rizos de la nuca a la frente, sin bajar por la cara (que mira a la derecha)
      for (let i = 0; i < 9; i++) { const ang = Math.PI * 0.8 + (i * Math.PI * 0.94) / 8; circle(c, hx + Math.cos(ang) * 11.6, hy + Math.sin(ang) * 11.6, 4.7 + (i % 2) * 0.8); }
      hairCap(c, hx, hy, ch.hair, 11.5, 0.95);   // flequillo alto: deja ver ojo y ceja
    } else if (ch.hs === 'short') {
      hairCap(c, hx, hy, ch.hair, 11.5, 0.55);
    } else if (ch.hs === 'bun') {
      c.fillStyle = ch.hair; circle(c, hx - 10.5, hy - 9, 5.4);
      hairCap(c, hx, hy, ch.hair, 11.5, 0.6);
    } else {
      hairCap(c, hx, hy, ch.hair, 11.5, ch.hs === 'bob' ? 0.7 : 0.62);
    }
    if (ch.hs === 'shoulder' || ch.hs === 'long') hairLock(c, hx, hy, ch, flow);
    // brazo cercano + objeto
    const nearArm = limb(c, 0, -30, arms[1][0], 14, arms[1][1], 13, 6.4, sleeve);
    if (ch.text) { c.fillStyle = '#fff'; c.font = `5.6px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(ch.text, 0.5, -20); }
    const hxp = nearArm.ex + Math.sin(nearArm.a1) * 2, hyp = nearArm.ey + Math.cos(nearArm.a1) * 2;
    c.fillStyle = ch.gloves || ch.skin; circle(c, hxp, hyp, 3.7);
    if (ch.cig) {                                                                       // cigarro
      c.save(); c.translate(hxp + 1, hyp - 1); c.rotate(-0.5 + Math.sin(p) * 0.1);
      c.fillStyle = '#f6f3ea'; c.fillRect(0, -1.2, 10, 2.4); c.fillStyle = '#e8742a'; c.fillRect(9.5, -1.2, 2.2, 2.4); c.restore();
      c.fillStyle = 'rgba(235,235,240,.5)';
      for (let i = 0; i < 3; i++) { const k = (t * 0.8 + i / 3) % 1; circle(c, hxp + 11 + k * 12 - 8, hyp - 6 - k * 22, 1.6 + k * 3); }
    }
    if (ch.mop) {                                                                       // fregona
      c.save(); c.translate(hxp, hyp); c.rotate(-0.38 + Math.sin(p) * 0.06);
      c.strokeStyle = '#a8794a'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-26, 3); c.lineTo(46, 0); c.stroke();
      c.fillStyle = '#e9e7df';
      for (let i = 0; i < 7; i++) { c.beginPath(); c.ellipse(46 + i * 1.2 - 3, 7 + (i % 3), 2.4, 8 + (i % 2) * 2, 0.2 - i * 0.07, 0, TAU); c.fill(); }
      c.fillStyle = '#4a7bd1'; c.fillRect(41, -2.5, 8, 5);
      c.restore();
    }
    c.restore();   // tronco
    c.restore();
  }

  /* ====================================================================
     ESCENARIOS (cambian con el nivel)
     ==================================================================== */
  function floorBase(c, d, W, H, GY, base, edge, mark, kind) {
    c.fillStyle = base; c.fillRect(0, GY, W, H - GY);
    c.fillStyle = edge; c.fillRect(0, GY - 2, W, 12);
    c.fillStyle = mark;
    if (kind === 'checker') {
      tiles(d, 46, 1, W, (x, i) => { for (let r = 0; r < 4; r++) if ((i + r) % 2 === 0) c.fillRect(x, GY + 10 + r * 28, 46, 28); });
    } else {
      tiles(d, 72, 1, W, (x) => { c.beginPath(); c.moveTo(x, GY + 28); c.lineTo(x + 40, GY + 28); c.lineTo(x + 34, GY + 34); c.lineTo(x - 6, GY + 34); c.fill(); });
      tiles(d, 110, 1, W, (x) => { c.fillRect(x, GY + 70, 54, 5); });
    }
  }

  const THEMES = [
    { name: 'Parque', draw(c, d, W, H, GY) {
      c.fillStyle = grad(c, 0, GY, '#74c9fb', '#e1f6ff'); c.fillRect(0, 0, W, GY);
      c.fillStyle = 'rgba(255,246,176,.9)'; circle(c, W - 70, 100, 34);
      c.fillStyle = 'rgba(255,255,255,.92)';
      tiles(d, 210, 0.06, W, (x, i) => { const y = 60 + R(i) * 170; circle(c, x + 30, y, 16); circle(c, x + 50, y - 9, 20); circle(c, x + 72, y, 15); c.fillRect(x + 30, y, 42, 15); });
      c.fillStyle = '#a5dd8f'; c.beginPath(); c.moveTo(0, GY);
      for (let x = 0; x <= W; x += 10) c.lineTo(x, GY - 70 - Math.sin((x + d * 0.15) / 55) * 22 - Math.sin((x + d * 0.15) / 23) * 6);
      c.lineTo(W, GY); c.fill();
      tiles(d, 150, 0.45, W, (x, i) => {
        const h = 90 + R(i, 1) * 60; c.fillStyle = '#8a5a3b'; c.fillRect(x + 60, GY - h, 9, h);
        c.fillStyle = R(i, 2) > 0.5 ? '#4fae5a' : '#3f9a52'; circle(c, x + 64, GY - h - 8, 34 + R(i, 3) * 10); circle(c, x + 42, GY - h + 10, 24); circle(c, x + 88, GY - h + 12, 26);
      });
      c.fillStyle = '#58b85c'; tiles(d, 110, 0.8, W, (x, i) => { circle(c, x + 20, GY - 6, 16); circle(c, x + 40, GY - 4, 20 + R(i) * 6); });
      c.fillStyle = '#7ec96b'; c.fillRect(0, GY - 14, W, 14);
      floorBase(c, d, W, H, GY, '#e7d5a6', '#7ec96b', 'rgba(150,120,70,.28)');
    } },
    { name: 'Calle', draw(c, d, W, H, GY) {
      c.fillStyle = grad(c, 0, GY, '#ffad84', '#ffe8c9'); c.fillRect(0, 0, W, GY);
      c.fillStyle = 'rgba(255,240,200,.95)'; circle(c, 90, GY - 150, 40);
      tiles(d, 130, 0.2, W, (x, i) => {
        const w = 74 + R(i) * 40, h = 150 + R(i, 1) * 190; c.fillStyle = '#d99aa2'; c.fillRect(x, GY - h, w, h);
        c.fillStyle = '#ffe9b0'; for (let yy = GY - h + 14; yy < GY - 20; yy += 26) for (let xx = x + 10; xx < x + w - 14; xx += 20) if (R(i + yy, xx) > 0.45) c.fillRect(xx, yy, 9, 12);
      });
      tiles(d, 180, 0.5, W, (x, i) => {
        const w = 96 + R(i, 4) * 40, h = 110 + R(i, 5) * 120; c.fillStyle = '#9a7188'; c.fillRect(x, GY - h, w, h);
        c.fillStyle = '#ffd98a'; for (let yy = GY - h + 12; yy < GY - 26; yy += 24) for (let xx = x + 10; xx < x + w - 12; xx += 22) if (R(i + yy, xx + 3) > 0.5) c.fillRect(xx, yy, 10, 13);
        c.fillStyle = '#6d4d66'; c.fillRect(x + 8, GY - 40, 28, 40);
      });
      tiles(d, 260, 0.85, W, (x) => { c.fillStyle = '#3d3a4a'; c.fillRect(x + 40, GY - 130, 5, 130); c.fillRect(x + 40, GY - 130, 24, 4); c.fillStyle = '#ffe7a6'; c.fillRect(x + 58, GY - 128, 14, 7); });
      floorBase(c, d, W, H, GY, '#8e8c9b', '#c9c6d2', 'rgba(255,255,255,.4)');
      c.fillStyle = '#a9a6b5'; c.fillRect(0, GY + 8, W, 4);
    } },
    { name: 'Entrada', draw(c, d, W, H, GY) {
      c.fillStyle = grad(c, 0, GY, '#efe9fb', '#d9d0f0'); c.fillRect(0, 0, W, GY);
      tiles(d, 230, 0.3, W, (x) => {
        c.fillStyle = '#bcb1de'; c.fillRect(x + 14, 70, 172, GY - 150);
        c.fillStyle = grad(c, 70, GY - 80, '#a7d8ff', '#e8f6ff'); c.fillRect(x + 20, 76, 160, GY - 162);
        c.fillStyle = '#bcb1de'; c.fillRect(x + 98, 76, 5, GY - 162);
        c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.moveTo(x + 30, 76); c.lineTo(x + 60, 76); c.lineTo(x + 30, 150); c.fill();
      });
      tiles(d, 250, 0.62, W, (x, i) => {
        c.fillStyle = '#f6f1e7'; c.fillRect(x + 100, 0, 36, GY); c.fillStyle = '#e1d8c6'; c.fillRect(x + 126, 0, 10, GY);
        c.fillStyle = '#b7683f'; c.beginPath(); c.moveTo(x + 40, GY); c.lineTo(x + 76, GY); c.lineTo(x + 72, GY - 30); c.lineTo(x + 44, GY - 30); c.fill();
        c.fillStyle = '#3f9a52'; for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(x + 58 + (k - 2.5) * 6, GY - 48, 5, 22, (k - 2.5) * 0.3, 0, TAU); c.fill(); }
      });
      floorBase(c, d, W, H, GY, '#e9e5f3', '#cfc7e3', 'rgba(120,100,170,.18)');
    } },
    { name: 'Oficina', draw(c, d, W, H, GY) {
      c.fillStyle = '#f1eee6'; c.fillRect(0, 0, W, GY);
      c.fillStyle = '#fff'; tiles(d, 120, 0.4, W, (x) => { c.fillRect(x + 10, 10, 70, 8); });
      tiles(d, 180, 0.28, W, (x, i) => {
        c.fillStyle = '#cfcab9'; c.fillRect(x + 6, 60, 152, GY - 130);
        c.save(); c.beginPath(); c.rect(x + 12, 66, 140, GY - 142); c.clip();
        c.fillStyle = grad(c, 66, GY - 80, '#8fd0ff', '#e2f4ff'); c.fillRect(x + 12, 66, 140, GY - 142);
        c.fillStyle = '#9db9d6'; for (let k = 0; k < 5; k++) { const bh = 40 + R(i + k, 2) * 90; c.fillRect(x + 14 + k * 28, GY - 76 - bh, 22, bh); }
        c.restore();
      });
      tiles(d, 230, 0.66, W, (x, i) => {
        c.fillStyle = '#5a5f73'; c.fillRect(x + 70, GY - 82, 34, 40); c.fillRect(x + 76, GY - 46, 6, 40);         // silla
        c.fillStyle = '#c9a77c'; c.fillRect(x + 30, GY - 52, 130, 8); c.fillRect(x + 36, GY - 44, 6, 44); c.fillRect(x + 146, GY - 44, 6, 44);
        c.fillStyle = '#2b2f3d'; c.fillRect(x + 96, GY - 96, 46, 32); c.fillStyle = '#5c8de0'; c.fillRect(x + 99, GY - 93, 40, 26); c.fillStyle = '#2b2f3d'; c.fillRect(x + 115, GY - 64, 8, 12);
        if (R(i, 7) > 0.4) { c.fillStyle = '#3f9a52'; circle(c, x + 188, GY - 70, 14); circle(c, x + 200, GY - 62, 11); c.fillStyle = '#b7683f'; c.fillRect(x + 182, GY - 44, 20, 16); }
      });
      floorBase(c, d, W, H, GY, '#8f98b3', '#6f7894', 'rgba(60,70,110,.28)');
    } },
    { name: 'Pasillo', draw(c, d, W, H, GY) {
      c.fillStyle = '#e8eef3'; c.fillRect(0, 0, W, GY);
      c.fillStyle = '#dfe6ec'; c.fillRect(0, 0, W, 26);
      tiles(d, 300, 0.35, W, (x, i) => {
        c.fillStyle = '#b9c6d2'; c.fillRect(x + 14, 80, 236, GY - 150);
        c.fillStyle = 'rgba(214,235,247,.9)'; c.fillRect(x + 20, 86, 224, GY - 162);
        c.fillStyle = '#fff'; c.fillRect(x + 62, 130, 130, 70); c.strokeStyle = '#9bb0c2'; c.lineWidth = 3; c.strokeRect(x + 62, 130, 130, 70);
        c.strokeStyle = '#4a7bd1'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 76, 190); c.lineTo(x + 100, 150); c.lineTo(x + 124, 172); c.lineTo(x + 160, 142); c.stroke();
      });
      tiles(d, 270, 0.66, W, (x, i) => {
        c.fillStyle = ['#9a7fb0', '#7fa2b0', '#b08a7f'][i % 3 < 0 ? 0 : Math.abs(i) % 3]; c.fillRect(x + 180, GY - 160, 62, 160);
        c.fillStyle = 'rgba(0,0,0,.14)'; c.fillRect(x + 180, GY - 160, 6, 160);
        c.fillStyle = '#e8e8ee'; c.fillRect(x + 196, GY - 190, 30, 16); c.fillStyle = '#7a8296'; c.font = `11px ${FONT}`; c.textAlign = 'center'; c.fillText(String(100 + (Math.abs(i) % 40)), x + 211, GY - 178);
        c.fillStyle = '#d6dbe3'; c.fillRect(x + 20, GY - 100, 8, 100); c.fillStyle = '#ffd24d'; c.fillRect(x + 16, GY - 118, 16, 20);
      });
      floorBase(c, d, W, H, GY, '#bcc3cc', '#9aa2ad', 'rgba(255,255,255,.28)');
    } },
    { name: 'Cafetería', draw(c, d, W, H, GY) {
      c.fillStyle = '#ffeedd'; c.fillRect(0, 0, W, GY);
      c.fillStyle = '#ffd9b3'; c.fillRect(0, 0, W, 20);
      tiles(d, 250, 0.32, W, (x, i) => {
        c.fillStyle = '#c9a97d'; c.fillRect(x + 20, 150, 200, 8); c.fillRect(x + 20, 260, 200, 8);
        for (let k = 0; k < 6; k++) { c.fillStyle = ['#ef6a5a', '#4a7bd1', '#f4c542', '#3f9a52'][(k + Math.abs(i)) % 4]; c.fillRect(x + 32 + k * 30, 128, 18, 22); c.fillRect(x + 38 + k * 30, 238, 16, 22); }
      });
      tiles(d, 300, 0.64, W, (x, i) => {
        c.fillStyle = '#e9d2b6'; c.fillRect(x + 10, GY - 70, 170, 70); c.fillStyle = '#c9a97d'; c.fillRect(x + 4, GY - 76, 182, 8);
        c.fillStyle = '#3a3a42'; c.fillRect(x + 36, GY - 122, 40, 46); c.fillStyle = '#ef6a5a'; c.fillRect(x + 44, GY - 114, 10, 8); c.fillStyle = '#fff'; c.fillRect(x + 48, GY - 92, 14, 14);
        c.fillStyle = '#dfe6ee'; c.fillRect(x + 210, GY - 150, 56, 150); c.fillStyle = '#bcc6d2'; c.fillRect(x + 252, GY - 130, 4, 40);
      });
      floorBase(c, d, W, H, GY, '#f5efe6', '#dccdb6', '#e3d5c0', 'checker');
    } },
    { name: 'Despacho', draw(c, d, W, H, GY) {
      c.fillStyle = grad(c, 0, GY, '#171233', '#2e2160'); c.fillRect(0, 0, W, GY);
      tiles(d, 240, 0.22, W, (x, i) => {
        c.fillStyle = '#d4af37'; c.fillRect(x + 14, 40, 184, GY - 90);
        c.save(); c.beginPath(); c.rect(x + 20, 46, 172, GY - 102); c.clip();
        c.fillStyle = grad(c, 46, GY - 56, '#1b2b5e', '#4a3f8f'); c.fillRect(x + 20, 46, 172, GY - 102);
        c.fillStyle = '#fff'; for (let k = 0; k < 14; k++) c.fillRect(x + 24 + R(i + k) * 160, 56 + R(i, k) * 120, 2, 2);
        c.fillStyle = '#fff6c9'; circle(c, x + 150, 100, 14);
        for (let k = 0; k < 6; k++) { const bh = 50 + R(i + k, 3) * 110; c.fillStyle = '#0e1536'; c.fillRect(x + 22 + k * 30, GY - 56 - bh, 26, bh); c.fillStyle = '#ffd98a'; for (let yy = GY - 52 - bh; yy < GY - 60; yy += 14) if (R(k + yy, i) > 0.5) c.fillRect(x + 28 + k * 30, yy, 4, 5); }
        c.restore();
      });
      tiles(d, 270, 0.58, W, (x, i) => {
        c.fillStyle = '#d4af37'; c.fillRect(x + 28, GY - 230, 92, 118); c.fillStyle = '#6b3fb0'; c.fillRect(x + 36, GY - 222, 76, 102);
        c.fillStyle = '#ff7a59'; circle(c, x + 74, GY - 172, 22); c.fillStyle = '#ffd24d'; c.fillRect(x + 36, GY - 150, 76, 6);
        c.fillStyle = '#2c6a46'; for (let k = 0; k < 7; k++) { c.beginPath(); c.ellipse(x + 190 + (k - 3) * 9, GY - 82, 7, 40, (k - 3) * 0.28, 0, TAU); c.fill(); }
        c.fillStyle = '#d4af37'; c.beginPath(); c.moveTo(x + 168, GY); c.lineTo(x + 212, GY); c.lineTo(x + 206, GY - 36); c.lineTo(x + 174, GY - 36); c.fill();
      });
      floorBase(c, d, W, H, GY, '#3a2766', '#2a1b4d', 'rgba(255,255,255,.1)');
      c.fillStyle = '#d4af37'; c.fillRect(0, GY + 10, W, 3);
    } },
  ];

  /* ====================================================================
     OBSTÁCULOS
     ==================================================================== */
  const LOW = {
    box: { w: 46, h: 40 }, bin: { w: 32, h: 46 }, plant: { w: 36, h: 52 },
    suitcase: { w: 44, h: 40 }, bucket: { w: 34, h: 38 },
  };
  const HIGH = ['lamp', 'hangplant', 'shirt', 'fan'];
  const SHIRTS = ['#e4572e', '#2e86e4', '#f2b84b'];

  function drawLow(c, o, GY) {
    const { w, h } = LOW[o.type], x = o.sx - w / 2, y = GY;
    c.fillStyle = 'rgba(0,0,0,.16)'; c.beginPath(); c.ellipse(o.sx, y + 2, w * 0.6, 4, 0, 0, TAU); c.fill();
    if (o.type === 'box') {
      c.fillStyle = '#c99a63'; Util.roundRect(c, x, y - h, w, h, 3); c.fill();
      c.fillStyle = '#e2bd8a'; c.fillRect(x + w / 2 - 4, y - h, 8, h); c.fillStyle = '#a97a47'; c.fillRect(x, y - 6, w, 6);
    } else if (o.type === 'bin') {
      c.fillStyle = '#7d8793'; c.beginPath(); c.moveTo(x + 2, y - h + 8); c.lineTo(x + w - 2, y - h + 8); c.lineTo(x + w - 6, y); c.lineTo(x + 6, y); c.fill();
      c.fillStyle = '#5e6772'; Util.roundRect(c, x - 2, y - h, w + 4, 9, 3); c.fill();
      c.strokeStyle = '#aab3be'; c.lineWidth = 2; for (let k = 1; k < 4; k++) { c.beginPath(); c.moveTo(x + 4 + k * 6, y - h + 14); c.lineTo(x + 6 + k * 5, y - 6); c.stroke(); }
    } else if (o.type === 'plant') {
      c.fillStyle = '#3f9a52'; for (let k = 0; k < 7; k++) { c.beginPath(); c.ellipse(o.sx + (k - 3) * 5, y - 36, 5, 17, (k - 3) * 0.3, 0, TAU); c.fill(); }
      c.fillStyle = '#b7683f'; c.beginPath(); c.moveTo(x + 4, y - 22); c.lineTo(x + w - 4, y - 22); c.lineTo(x + w - 9, y); c.lineTo(x + 9, y); c.fill();
      c.fillStyle = '#9a5532'; c.fillRect(x + 2, y - 26, w - 4, 6);
    } else if (o.type === 'suitcase') {
      c.strokeStyle = '#40505a'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.arc(o.sx, y - h + 6, 9, Math.PI, 0); c.stroke();
      c.fillStyle = '#2fb5a6'; Util.roundRect(c, x, y - h + 4, w, h - 8, 6); c.fill();
      c.fillStyle = '#23958a'; c.fillRect(x + 9, y - h + 4, 5, h - 8); c.fillRect(x + w - 14, y - h + 4, 5, h - 8);
      c.fillStyle = '#d6dde2'; c.fillRect(x + w / 2 - 3, y - h + 14, 6, 5);
      c.fillStyle = '#2a2f36'; circle(c, x + 8, y - 3, 4); circle(c, x + w - 8, y - 3, 4);
    } else {                                                                               // cubo
      c.strokeStyle = '#8b94a0'; c.lineWidth = 2.5; c.lineCap = 'round'; c.beginPath(); c.ellipse(o.sx, y - h + 4, w / 2 - 1, 15, 0, Math.PI, 0); c.stroke();
      c.fillStyle = '#f0b429'; c.beginPath(); c.moveTo(x + 2, y - h + 4); c.lineTo(x + w - 2, y - h + 4); c.lineTo(x + w - 6, y); c.lineTo(x + 6, y); c.fill();
      c.fillStyle = '#d99a1a'; Util.roundRect(c, x - 1, y - h, w + 2, 7, 3); c.fill();
      c.fillStyle = '#fff'; circle(c, x + 9, y - h, 4); circle(c, x + 17, y - h - 2, 5); circle(c, x + 25, y - h, 4);
      c.fillStyle = '#d99a1a'; c.fillRect(x + 6, y - 14, w - 12, 3);
    }
  }

  // Objetos que cuelgan del techo: hay que agacharse. Ocupan la franja [GY-112, GY-70].
  function drawHigh(c, o, GY) {
    const sx = o.sx, top = GY - 112, bot = GY - 70;
    c.lineCap = 'round';
    if (o.type === 'lamp') {
      c.strokeStyle = '#4b4f5f'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, -700); c.lineTo(sx, top + 4); c.stroke();
      c.fillStyle = '#4b4f5f'; Util.roundRect(c, sx - 6, top, 12, 9, 3); c.fill();
      c.fillStyle = '#f2b84b'; c.beginPath(); c.moveTo(sx - 12, top + 9); c.lineTo(sx + 12, top + 9); c.lineTo(sx + 33, bot - 6); c.lineTo(sx - 33, bot - 6); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(sx - 9, top + 11); c.lineTo(sx - 3, top + 11); c.lineTo(sx - 16, bot - 8); c.lineTo(sx - 24, bot - 8); c.closePath(); c.fill();
      c.fillStyle = '#d99a2b'; Util.roundRect(c, sx - 35, bot - 8, 70, 8, 3); c.fill();
      c.fillStyle = 'rgba(255,240,170,.55)'; circle(c, sx, bot - 1, 9);
    } else if (o.type === 'hangplant') {
      c.strokeStyle = '#a68a64'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(sx - 17, -700); c.lineTo(sx - 15, top + 18); c.moveTo(sx + 17, -700); c.lineTo(sx + 15, top + 18); c.moveTo(sx, -700); c.lineTo(sx, top + 14); c.stroke();
      c.fillStyle = '#3f9a52';
      for (let k = 0; k < 6; k++) { c.beginPath(); c.ellipse(sx + (k - 2.5) * 8, top + 14, 5, 15, (k - 2.5) * 0.45, 0, TAU); c.fill(); }
      c.fillStyle = '#58b85c'; c.beginPath(); c.ellipse(sx - 24, bot - 8, 5, 13, 0.5, 0, TAU); c.fill(); c.beginPath(); c.ellipse(sx + 24, bot - 4, 5, 12, -0.5, 0, TAU); c.fill();
      c.fillStyle = '#b7683f'; c.beginPath(); c.moveTo(sx - 21, top + 18); c.lineTo(sx + 21, top + 18); c.lineTo(sx + 14, bot - 2); c.lineTo(sx - 14, bot - 2); c.closePath(); c.fill();
      c.fillStyle = '#9a5532'; c.fillRect(sx - 23, top + 16, 46, 6);
    } else if (o.type === 'shirt') {
      const col = SHIRTS[o.k];
      c.strokeStyle = '#6b6f80'; c.lineWidth = 2; c.beginPath(); c.moveTo(sx, -700); c.lineTo(sx, top + 4); c.stroke();
      c.strokeStyle = '#b9a07a'; c.lineWidth = 3; c.beginPath(); c.arc(sx, top + 6, 3.5, Math.PI * 0.2, Math.PI * 1.7); c.stroke();
      c.beginPath(); c.moveTo(sx, top + 9); c.lineTo(sx - 24, top + 19); c.lineTo(sx + 24, top + 19); c.stroke();
      c.fillStyle = col; c.beginPath();
      c.moveTo(sx - 11, top + 17); c.lineTo(sx - 34, top + 27); c.lineTo(sx - 28, top + 38); c.lineTo(sx - 18, top + 33);
      c.lineTo(sx - 18, bot); c.lineTo(sx + 18, bot); c.lineTo(sx + 18, top + 33); c.lineTo(sx + 28, top + 38); c.lineTo(sx + 34, top + 27); c.lineTo(sx + 11, top + 17);
      c.quadraticCurveTo(sx, top + 26, sx - 11, top + 17); c.closePath(); c.fill();
      c.fillStyle = 'rgba(255,255,255,.28)'; c.fillRect(sx - 18, top + 36, 36, 5);
    } else {                                                                                // ventilador de techo
      c.strokeStyle = '#6b6f80'; c.lineWidth = 3; c.beginPath(); c.moveTo(sx, -700); c.lineTo(sx, top + 6); c.stroke();
      c.fillStyle = '#6b6f80'; Util.roundRect(c, sx - 15, top + 4, 30, 15, 6); c.fill();
      c.fillStyle = '#4b4f5f'; Util.roundRect(c, sx - 6, top + 17, 12, 8, 3); c.fill();
      const ph = performance.now() / 55;
      c.fillStyle = 'rgba(120,90,60,.28)'; Util.roundRect(c, sx - 40, top + 25, 80, 9, 4.5); c.fill();
      c.fillStyle = '#8a6a48';
      for (let k = 0; k < 3; k++) { const bx = sx + Math.cos(ph + k * 2.094) * 33; c.beginPath(); c.ellipse(bx, top + 29.5, 14 - Math.abs(Math.sin(ph + k * 2.094)) * 4, 4.5, 0, 0, TAU); c.fill(); }
    }
  }

  /* ====================================================================
     BOCADILLO DE DIÁLOGO
     ==================================================================== */
  function bubble(c, name, text, ax, ay, W) {
    c.font = `15px ${FONT}`;
    const words = text.split(' '), lines = []; let cur = '';
    words.forEach((w) => { const t = cur ? cur + ' ' + w : w; if (c.measureText(t).width > 180 && cur) { lines.push(cur); cur = w; } else cur = t; });
    lines.push(cur);
    const tw = Math.max(c.measureText(name).width, ...lines.map((l) => c.measureText(l).width));
    const w = tw + 28, h = lines.length * 19 + 34;
    const bx = Math.max(10, Math.min(W - w - 10, ax - w / 2)), by = ay - h - 18;
    c.fillStyle = 'rgba(0,0,0,.2)'; Util.roundRect(c, bx + 2, by + 4, w, h, 14); c.fill();
    c.fillStyle = '#fff'; Util.roundRect(c, bx, by, w, h, 14); c.fill();
    const tx = Math.max(bx + 18, Math.min(bx + w - 18, ax));
    c.beginPath(); c.moveTo(tx - 9, by + h - 1); c.lineTo(tx + 9, by + h - 1); c.lineTo(ax, ay - 2); c.closePath(); c.fill();
    c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillStyle = '#a100ff'; c.font = `13px ${FONT}`; c.fillText(name, bx + w / 2, by + 20);
    c.fillStyle = '#2a2133'; c.font = `15px ${FONT}`;
    lines.forEach((l, i) => c.fillText(l, bx + w / 2, by + 40 + i * 19));
  }

  /* ====================================================================
     ILUSTRACIÓN DE LA TARJETA (Teresa + los que la persiguen)
     ==================================================================== */
  function drawCardArt(box) {
    const cv = document.createElement('canvas');
    box.appendChild(cv);
    const paint = () => {
      const w = box.clientWidth || 330, h = box.clientHeight || 96, dpr = Math.min(window.devicePixelRatio || 1, 3);
      cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
      const c = cv.getContext('2d');
      c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
      const gy = h - 8, sc = 0.74;
      c.fillStyle = 'rgba(255,255,255,.3)'; c.fillRect(0, gy + 1, w, 3);
      c.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 6; i++) c.fillRect(w - 30 - i * 56, gy + 8, 28, 2);
      const order = ['teresa', 'gontxi', 'marta', 'ale', 'esperanza', 'mercedes'];
      let x = w - 50;
      order.forEach((id, i) => {
        if (x < 24) return;
        drawPerson(c, CAST[id], x, gy, { pose: 'run', phase: 0.5 + i * 2.3, speed: i ? 190 : 260, scale: sc, t: i * 0.7, mood: i ? 'mean' : 'happy' });
        x -= i === 0 ? 62 : 46;
      });
    };
    paint();
    if (window.ResizeObserver) new ResizeObserver(paint).observe(box);
  }

  /* ====================================================================
     JUEGO
     ==================================================================== */
  App.runnerKit = { drawPerson, CAST, THEMES, LEVELS, drawLow, drawHigh, LOW, HIGH };   // (útil para pruebas)

  App.register({
    id: 'runner',
    name: 'Office Surfers',
    icon: '',
    wide: true,
    art: drawCardArt,
    colors: ['#9b2cff', '#ff5e8a'],
    tiers: [150, 500, 1100],   // metros
    howto: { big: 'Toca rápido para correr', lines: ['Desliza ↑ para saltar y ↓ para agacharte', '¡Que no te pillen!'] },

    start(api) {
      const W = 380;
      const sw = api.stage.clientWidth, sh = api.stage.clientHeight;
      const H = Math.max(560, Math.min(820, Math.round((W * sh) / sw)));
      const { cv, ctx } = Util.canvas(api.stage, W, H);
      const padTop = Math.max(0, (sh - parseFloat(cv.style.height)) / 2);
      cv.style.marginTop = padTop + 'px';
      api.stage.style.background = '#1d1633';
      const S = 0.85;                                // tamaño de los muñecos y objetos
      const GY = H - 130, TX = 200;                  // Teresa, más adelantada

      // ---- parámetros ----
      const TAP = 45, DRAG = 0.7, VMAX = 460;       // cada toque suma 45; sin tocar, pierde ~50 % cada segundo
      const GAP_MAX = TX - 46, GAP_CATCH = 26;       // separación máxima = la que cabe en pantalla
      const GAP_RATE = 0.58;                          // cuánto se abre o cierra la distancia por cada px/s de diferencia
      const JUMP_V = 520, GRAV = 1700, SLIDE_T = 0.55;

      // ---- estado ----
      let lvl = 0, dist = 0, lvlStart = 0, v = 0, gap = GAP_MAX * 0.8, enterT = 1;
      let started = false, state = 'play';          // play | caught | won
      let t = 0, phase = 0, cPhase = 0;
      const T = { h: 0, vy: 0, slide: 0, stun: 0, inv: 0 };
      let obs = [], nextObs = 750, shake = 0, endAt = 0;
      let banner = { a: '', b: '', t: 0 };
      let theme = 0, themeFrom = 0, themeT = 1;
      let prevChaser = null, flash = 0;
      const showBanner = (n) => { banner = { a: `Nivel ${n + 1}`, b: LEVELS[n].name, t: 2.4 }; };
      showBanner(0);

      const hint = document.createElement('div');
      hint.className = 'hint';
      hint.style.cssText = 'background:none;padding:0;font-size:28px;top:62%;color:#fff;text-shadow:0 2px 0 rgba(40,20,70,.9),0 0 10px rgba(40,20,70,.7);';
      hint.textContent = '¡Toca para correr!';
      api.stage.appendChild(hint);

      // ---- entrada ----
      const tap = () => {
        if (state !== 'play') return;
        if (!started) { started = true; hint.remove(); }
        v = Math.min(VMAX, v + TAP);
      };
      const jump = () => { if (state === 'play' && T.h <= 0 && T.slide <= 0) { T.vy = JUMP_V; if (!started) { started = true; hint.remove(); } } };
      const slide = () => {
        if (state !== 'play') return;
        if (T.h > 0) { T.vy = Math.min(T.vy, -520); return; }     // en el aire: caída rápida
        T.slide = SLIDE_T;
        if (!started) { started = true; hint.remove(); }
      };
      const gestures = new Map();
      const stage = api.stage;
      const onDown = (e) => { e.preventDefault(); gestures.set(e.pointerId, { x: e.clientX, y: e.clientY, done: false }); tap(); };
      const onMove = (e) => {
        const g = gestures.get(e.pointerId); if (!g || g.done) return;
        const dx = e.clientX - g.x, dy = e.clientY - g.y;
        if (Math.abs(dy) > 26 && Math.abs(dy) > Math.abs(dx) * 1.2) { g.done = true; if (dy < 0) jump(); else slide(); }
      };
      const onUp = (e) => gestures.delete(e.pointerId);
      stage.addEventListener('pointerdown', onDown);
      stage.addEventListener('pointermove', onMove);
      stage.addEventListener('pointerup', onUp);
      stage.addEventListener('pointercancel', onUp);
      const onKey = (e) => {
        if (e.repeat) return;
        if (e.code === 'Space' || e.code === 'ArrowRight') { e.preventDefault(); tap(); }
        else if (e.code === 'ArrowUp') { e.preventDefault(); jump(); }
        else if (e.code === 'ArrowDown') { e.preventDefault(); slide(); }
      };
      window.addEventListener('keydown', onKey);

      // ---- lógica ----
      const spawn = () => {
        const high = R(nextObs, 9) < 0.36;
        const keys = Object.keys(LOW);
        obs.push(high
          ? { kind: 'high', x: nextObs, type: HIGH[Math.floor(R(nextObs, 3) * HIGH.length)], k: Math.floor(R(nextObs, 8) * SHIRTS.length) }
          : { kind: 'low', x: nextObs, type: keys[Math.floor(R(nextObs, 4) * keys.length)] });
        nextObs += 400 + R(nextObs, 5) * 240;
      };

      const hits = (o) => {
        const sx = TX + (o.x - dist);
        const tl = TX - 10 * S, tr = TX + 10 * S;
        const top = GY - T.h - (T.slide > 0 ? 44 : 96) * S, bot = GY - T.h;
        if (o.kind === 'low') {
          const { w, h } = LOW[o.type];
          return tr > sx - (w / 2 - 3) * S && tl < sx + (w / 2 - 3) * S && bot > GY - (h - 8) * S;
        }
        return tr > sx - 34 * S && tl < sx + 34 * S && top < GY - 70 * S && bot > GY - 112 * S;
      };

      const levelUp = () => {
        prevChaser = { id: LEVELS[lvl].id, x: TX - gap, t: 0 };
        lvl++;
        if (lvl >= LEVELS.length) { state = 'won'; endAt = t + 2.4; return; }
        lvlStart = dist; gap = Math.max(gap, GAP_MAX * 0.8); enterT = 0;
        themeFrom = theme; theme = LEVELS[lvl].theme; themeT = 0;
        showBanner(lvl);
      };

      const finish = (won) => {
        const meters = Math.floor(dist / 10);
        if (won) api.end(meters, `${meters} m · ¡Ni Mercedes ha podido contigo!`, '¡Has escapado de todos!');
        else api.end(meters, `Te ha pillado ${LEVELS[lvl].name} · ${meters} m`, LEVELS[lvl].say);
      };

      const step = (dt) => {
        t += dt;
        if (banner.t > 0) banner.t -= dt;
        if (themeT < 1) themeT = Math.min(1, themeT + dt / 1.6);
        if (enterT < 1) enterT = Math.min(1, enterT + dt / 0.9);
        if (shake > 0) shake -= dt;
        if (flash > 0) flash -= dt;
        if (prevChaser) { prevChaser.t += dt; if (prevChaser.t > 0.9) prevChaser = null; }

        if (state === 'play' && started) {
          v *= Math.exp(-DRAG * dt);
          dist += v * dt;
          gap = Math.min(GAP_MAX, gap + (v - LEVELS[lvl].speed) * GAP_RATE * dt);
          cPhase += LEVELS[lvl].speed * 0.075 * dt;
          if (gap <= GAP_CATCH) { state = 'caught'; v = 0; endAt = t + 2.4; }
          else if (dist - lvlStart >= LEVELS[lvl].dist) levelUp();
        } else if (state === 'won') {
          v = Math.max(v, 200); dist += v * dt;
        }
        phase += v * 0.075 * dt;

        // salto / agachado
        if (T.h > 0 || T.vy > 0) { T.vy -= GRAV * dt; T.h += T.vy * dt; if (T.h <= 0) { T.h = 0; T.vy = 0; } }
        if (T.slide > 0) T.slide -= dt;
        if (T.stun > 0) T.stun -= dt;
        if (T.inv > 0) T.inv -= dt;

        // obstáculos
        if (state === 'play' && started) {
          while (nextObs < dist + W + 140) spawn();
          if (T.inv <= 0) for (const o of obs) if (hits(o)) { T.stun = 0.55; T.inv = 1.0; v *= 0.35; shake = 0.25; flash = 0.2; break; }
        }
        obs = obs.filter((o) => o.x > dist - 140);

        api.setScore(Math.floor(dist / 10));
        if ((state === 'caught' || state === 'won') && t >= endAt) { const won = state === 'won'; state = state + '-done'; finish(won); }
      };

      // ---- dibujo ----
      const drawBg = () => {
        const d = dist;
        if (themeT < 1) { THEMES[themeFrom].draw(ctx, d, W, H, GY); ctx.globalAlpha = themeT; }
        THEMES[theme].draw(ctx, d, W, H, GY);
        ctx.globalAlpha = 1;
      };

      const render = () => {
        ctx.save();
        if (shake > 0) ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4);
        drawBg();
        for (const o of obs) {
          o.sx = TX + (o.x - dist); if (o.sx < -80 || o.sx > W + 80) continue;
          ctx.save(); ctx.translate(o.sx, GY); ctx.scale(S, S); ctx.translate(-o.sx, -GY);
          o.kind === 'low' ? drawLow(ctx, o, GY) : drawHigh(ctx, o, GY);
          ctx.restore();
        }

        const cur = LEVELS[lvl] || LEVELS[LEVELS.length - 1];
        const cx = TX - gap;
        const speaking = state.startsWith('caught');
        // perseguidor saliente
        if (prevChaser) {
          const px = prevChaser.x - prevChaser.t * 200;
          ctx.globalAlpha = Math.max(0, 1 - prevChaser.t / 0.9);
          drawPerson(ctx, CAST[prevChaser.id], px, GY, { pose: 'run', phase: cPhase, speed: 120, t, mood: 'happy', scale: S });
          ctx.globalAlpha = 1;
        }
        // perseguidor
        if (state !== 'won') {
          const ease = 1 - Math.pow(1 - enterT, 3), dx = -40 + (cx + 40) * ease;      // entra desde la izquierda
          const idle = speaking || !started;
          ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(dx, GY + 2, 24 * S, 5, 0, 0, TAU); ctx.fill();
          drawPerson(ctx, CAST[cur.id], dx, GY, { pose: idle ? 'idle' : 'run', phase: cPhase, speed: idle ? 0 : cur.speed, t, mood: speaking ? 'mean' : 'happy', scale: S });
        }
        // Teresa
        ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(TX, GY + 2, (22 - Math.min(8, T.h / 10)) * S, 5, 0, 0, TAU); ctx.fill();
        let pose = 'run';
        if (speaking) pose = 'caught'; else if (T.stun > 0) pose = 'stumble'; else if (T.h > 0) pose = 'jump'; else if (T.slide > 0) pose = 'slide';
        if (state === 'won') pose = 'run';
        if (!(T.inv > 0 && Math.floor(t * 18) % 2 === 0 && T.stun <= 0)) {
          drawPerson(ctx, CAST.teresa, TX, GY - T.h, { pose, phase, speed: state === 'won' ? 260 : v, t, mood: speaking ? 'scared' : 'happy', scale: S });
        }
        // velocidad / peligro
        if (state === 'play' && started) {
          const danger = Math.max(0, 1 - (gap - GAP_CATCH) / 110);
          if (danger > 0) { const g = ctx.createLinearGradient(0, 0, 110, 0); g.addColorStop(0, `rgba(255,40,70,${0.5 * danger})`); g.addColorStop(1, 'rgba(255,40,70,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 110, H); }
          if (v < 55 && T.stun <= 0) { ctx.fillStyle = `rgba(255,255,255,${0.55 + 0.45 * Math.sin(t * 9)})`; ctx.font = `22px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(40,20,70,.7)'; ctx.strokeText('¡TOCA!', W / 2, GY + 70); ctx.fillText('¡TOCA!', W / 2, GY + 70); }
        }
        // barra de nivel
        const frac = state === 'won' ? 1 : Math.min(1, (dist - lvlStart) / cur.dist);
        ctx.fillStyle = 'rgba(30,15,60,.45)'; Util.roundRect(ctx, 16, 12, W - 32, 10, 5); ctx.fill();
        ctx.fillStyle = '#c44dff'; Util.roundRect(ctx, 16, 12, Math.max(10, (W - 32) * frac), 10, 5); ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.5; Util.roundRect(ctx, 16, 12, W - 32, 10, 5); ctx.stroke();
        ctx.fillStyle = '#fff'; ctx.font = `13px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
        ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(40,20,70,.55)';
        const lab = `Nivel ${Math.min(lvl + 1, LEVELS.length)}/${LEVELS.length} · ${THEMES[theme].name}`;
        ctx.strokeText(lab, W / 2, 40); ctx.fillText(lab, W / 2, 40);
        // aviso de nivel
        if (banner.t > 0) {                                  // nivel: texto grande en el centro, sin burbuja
          const el = 2.4 - banner.t;
          const a = Math.min(1, el * 4, banner.t * 2.5), k = 0.88 + 0.12 * Math.min(1, el * 4);
          ctx.save(); ctx.globalAlpha = a; ctx.translate(W / 2, H * 0.4); ctx.scale(k, k);
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
          ctx.strokeStyle = 'rgba(40,20,70,.9)'; ctx.fillStyle = '#fff';
          ctx.font = `24px ${FONT}`; ctx.lineWidth = 6; ctx.strokeText(banner.a, 0, -34); ctx.fillText(banner.a, 0, -34);
          ctx.font = `50px ${FONT}`; ctx.lineWidth = 9; ctx.strokeText(banner.b, 0, 8); ctx.fillText(banner.b, 0, 8);
          ctx.restore();
        }
        if (flash > 0) { ctx.fillStyle = `rgba(255,255,255,${flash * 2})`; ctx.fillRect(0, 0, W, H); }
        // frase al ser pillada
        if (speaking) bubble(ctx, cur.name === 'Mercedes Oblanca' ? 'Mercedes' : cur.name, cur.say, cx, GY - 104 * S, W);
        if (state === 'won' || state === 'won-done') {
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
          ctx.font = `36px ${FONT}`; ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(40,20,70,.9)'; ctx.fillStyle = '#fff';
          ctx.strokeText('¡Has escapado', W / 2, H * 0.36); ctx.fillText('¡Has escapado', W / 2, H * 0.36);
          ctx.strokeText('de todos!', W / 2, H * 0.36 + 44); ctx.fillText('de todos!', W / 2, H * 0.36 + 44);
        }
        ctx.restore();
      };

      const stopLoop = Util.loop((dt) => { step(dt); render(); });

      return {
        destroy() {
          stopLoop();
          api.stage.style.background = '';
          stage.removeEventListener('pointerdown', onDown);
          stage.removeEventListener('pointermove', onMove);
          stage.removeEventListener('pointerup', onUp);
          stage.removeEventListener('pointercancel', onUp);
          window.removeEventListener('keydown', onKey);
        },
        // Solo para pruebas
        __test: { tap, jump, slide, state: () => ({ lvl, dist, v, gap, state, T, obs: obs.map((o) => ({ kind: o.kind, d: o.x - dist })) }), addObs(o) { obs.push(Object.assign({ x: dist + o.d, k: 0 }, o)); }, setLevel(n) { lvl = n; lvlStart = dist; theme = LEVELS[n].theme; themeT = 1; gap = GAP_MAX * 0.8; banner.t = 0; enterT = 1; }, force(o) { Object.assign(T, o.T || {}); if (o.v != null) v = o.v; if (o.gap != null) gap = o.gap; if (o.started) { started = true; hint.remove(); } } },
      };
    },
  });
})();
