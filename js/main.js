/* PlayVantage — núcleo: menú, pantalla de juego y utilidades compartidas.
   Sin usuarios ni progreso guardado: cada partida empieza de cero. */
(function () {
  const $ = (id) => document.getElementById(id);

  const App = {
    games: [],
    current: null,   // { def, instance }

    register(def) { this.games.push(def); },

    boot() {
      this.renderHome();
      $('backBtn').onclick = () => this.goHome();
      $('menuBtn').onclick = () => this.goHome();
      $('retryBtn').onclick = () => this.restart();
      $('howto').onclick = () => { if (this.howtoGo) this.howtoGo(); };
      // Botón (+): despliega Zara y Meditación; se cierra al tocar fuera o al elegir
      const plus = $('plusBtn'), menu = $('plusMenu');
      const setMenu = (open) => { menu.classList.toggle('hidden', !open); plus.setAttribute('aria-expanded', open); };
      plus.onclick = (e) => { e.stopPropagation(); setMenu(menu.classList.contains('hidden')); };
      // Con el menú abierto, un toque fuera solo lo cierra (no abre lo que haya debajo)
      document.addEventListener('click', (e) => {
        if (menu.classList.contains('hidden') || menu.contains(e.target) || plus.contains(e.target)) return;
        e.stopPropagation(); e.preventDefault();
        setMenu(false);
      }, true);
      menu.querySelectorAll('.plus-item').forEach((it) => it.addEventListener('click', () => setMenu(false)));
      $('medBtn').onclick = () => this.open(App.meditation);
      // Ventana de una carpeta de juegos: se cierra con la X o tocando fuera
      $('folder').onclick = (e) => { if (e.target === $('folder')) this.closeFolder(); };
      $('folderClose').onclick = () => this.closeFolder();
      // Evita el zoom por doble toque y el menú contextual en iOS/Android.
      document.addEventListener('dblclick', (e) => e.preventDefault(), { passive: false });
      document.addEventListener('contextmenu', (e) => e.preventDefault());
      window.addEventListener('popstate', () => { if (this.current) this.goHome(true); });
    },

    renderHome() {
      const grid = $('grid');
      grid.innerHTML = '';
      for (const g of this.games) {
        if (g.group) continue;   // los juegos de una carpeta se abren desde su ventana
        const b = document.createElement('button');
        b.className = 'game-card' + (g.soon ? ' soon' : '') + (g.wide ? ' wide' : '');
        b.style.setProperty('--c1', g.colors[0]);
        b.style.setProperty('--c2', g.colors[1]);
        b.innerHTML =
          (g.icon ? `<div class="emoji">${g.icon}</div>` : '') +
          `<div><div class="name">${g.name}</div>${g.desc ? `<div class="desc">${g.desc}</div>` : ""}</div>` +
          (g.soon ? '<span class="tag">Pronto</span>' : '');
        b.onclick = () => (g.folder ? this.openFolder(g) : this.open(g));
        grid.appendChild(b);
        if (g.art) { const box = document.createElement('div'); box.className = 'card-art'; b.appendChild(box); g.art(box); }
      }
    },

    /* Ventana emergente con los juegos de una carpeta */
    openFolder(folder) {
      const list = $('folderGrid');
      $('folderTitle').textContent = folder.name;
      list.innerHTML = '';
      for (const g of this.games.filter((x) => x.group === folder.id)) {
        // Con href, la tarjeta es un enlace externo (se abre en otra pestaña o en la app)
        const b = document.createElement(g.href ? 'a' : 'button');
        b.className = 'game-card mini';
        b.style.setProperty('--c1', g.colors[0]);
        b.style.setProperty('--c2', g.colors[1]);
        b.innerHTML = (g.icon ? `<div class="emoji">${g.icon}</div>` : '') + `<div class="name">${g.name}</div>`;
        if (g.href) {
          b.href = g.href; b.target = '_blank'; b.rel = 'noopener';
          b.onclick = () => this.closeFolder();
        } else b.onclick = () => { this.closeFolder(); this.open(g); };
        list.appendChild(b);
      }
      $('folder').classList.remove('hidden');
    },

    closeFolder() { $('folder').classList.add('hidden'); },

    open(def) {
      $('home').classList.add('hidden');
      $('game').classList.remove('hidden');
      $('gameTitle').textContent = def.name;
      $('game').classList.toggle('no-score', !!def.noScore);
      $('scoreLabel').textContent = def.scoreLabel || 'puntos';
      $('game').dataset.screen = def.id;
      history.pushState({ game: def.id }, '');
      this.launch(def);
    },

    launch(def, skipIntro) {
      this.stop();
      $('overlay').classList.add('hidden');
      const stage = $('stage');
      stage.innerHTML = '';
      this.setScore(0);
      let ended = false;
      const api = {
        stage,
        setScore: (n) => this.setScore(n),
        end: (score, text, title) => {
          if (ended) return;
          ended = true;
          this.showEnd(score, text || '', title);
        },
        // Vuelve a mostrar las instrucciones en mitad de la partida; al tocar, sigue
        howto: (onClose) => this.showHowto(def, onClose || (() => {}), 'Toca la pantalla para seguir'),
      };
      // Espera a que el layout esté listo para que el juego mida bien el escenario.
      const session = { def, instance: {} };
      this.current = session;
      const begin = () => requestAnimationFrame(() => {
        if (this.current === session) session.instance = def.start(api) || {};
      });
      // Al abrir el juego desde el menú: pantalla sombreada con las instrucciones; al tocarla empieza
      if (def.howto && !skipIntro) this.showHowto(def, begin); else begin();
    },

    showHowto(def, begin, goText) {
      const h = $('howto');
      h.querySelector('.howto-icon').innerHTML = def.icon || '';
      h.querySelector('.howto-name').textContent = def.name;
      h.querySelector('.howto-big').textContent = def.howto.big;
      const box = h.querySelector('.howto-lines'); box.innerHTML = '';
      h.querySelector('.howto-go').textContent = goText || 'Toca la pantalla para empezar';
      (def.howto.lines || []).forEach((t) => { const p = document.createElement('p'); p.className = 'howto-line'; p.textContent = t; box.appendChild(p); });
      h.classList.remove('hidden'); $('game').classList.add('howto-open');
      this.howtoGo = () => { this.hideHowto(); begin(); };
    },

    hideHowto() {
      this.howtoGo = null;
      $('howto').classList.add('hidden'); $('game').classList.remove('howto-open');
    },

    restart() { if (this.current) this.launch(this.current.def, true); },

    stop() {
      if (this.current && this.current.instance.destroy) this.current.instance.destroy();
      this.current = null;
      this.hideHowto();
    },

    goHome(fromPop) {
      const def = this.current && this.current.def;
      this.stop();
      $('stage').innerHTML = '';
      $('overlay').classList.add('hidden');
      $('game').classList.add('hidden');
      $('home').classList.remove('hidden');
      if (!fromPop && history.state && history.state.game) history.back();
      // Si el juego venía de una carpeta, se vuelve a su ventana para elegir otro
      const folder = def && def.group && this.games.find((g) => g.id === def.group);
      if (folder) this.openFolder(folder);
    },

    setScore(n) { $('score').textContent = n; },

    /* Mensajes del final según lo bien o mal que haya ido */
    MESSAGES: {
      muyMal: ['cooked', 'en serio bro?', 'hermana...'],
      regular: ['ánimo, al menos no ha sido un 0', 'mejor dedícate solo a la consultoría', 'boooooring'],
      casiBien: ['vale vale, not bad'],
      bien: ['WOOOOOO', 'no te valoran lo suficiente en Accenture, pásate a esto', 'TOMA'],
    },

    endMessage(score) {
      const def = this.current && this.current.def;
      const [a, b, c] = (def && def.tiers) || [1, 2, 3];
      const level = score < a ? 'muyMal' : score < b ? 'regular' : score < c ? 'casiBien' : 'bien';
      const list = this.MESSAGES[level];
      return list[Math.floor(Math.random() * list.length)];
    },

    showEnd(score, text, title) {
      $('ovTitle').textContent = title || this.endMessage(score);
      $('ovScore').textContent = score;
      $('ovText').textContent = text;
      setTimeout(() => $('overlay').classList.remove('hidden'), 450);
    },

  };

  /* ---------- Utilidades compartidas por los juegos ---------- */
  const Util = {
    /* Crea un canvas nítido (devicePixelRatio) que ocupa el elemento padre.
       Si se pasa logicalW/H, el contenido se escala manteniendo proporción. */
    canvas(parent, logicalW, logicalH) {
      const cv = document.createElement('canvas');
      parent.appendChild(cv);
      const ctx = cv.getContext('2d');
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      const pw = parent.clientWidth, ph = parent.clientHeight;
      let W, H, scale;
      if (logicalW) {
        scale = Math.min(pw / logicalW, ph / logicalH);
        W = logicalW; H = logicalH;
      } else {
        scale = 1; W = pw; H = ph;
      }
      cv.style.width = W * scale + 'px';
      cv.style.height = H * scale + 'px';
      cv.style.margin = '0 auto';
      cv.width = Math.round(W * scale * dpr);
      cv.height = Math.round(H * scale * dpr);
      ctx.setTransform(scale * dpr, 0, 0, scale * dpr, 0, 0);
      // Convierte coordenadas de un evento a coordenadas lógicas del juego.
      const toLocal = (e) => {
        const r = cv.getBoundingClientRect();
        return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
      };
      return { cv, ctx, W, H, toLocal };
    },

    /* Bucle de animación con delta en segundos; devuelve una función para pararlo. */
    loop(fn) {
      let last = performance.now(), id, alive = true;
      const tick = (t) => {
        if (!alive) return;
        const dt = Math.min(0.05, (t - last) / 1000);
        last = t;
        fn(dt);
        id = requestAnimationFrame(tick);
      };
      id = requestAnimationFrame(tick);
      return () => { alive = false; cancelAnimationFrame(id); };
    },

    shuffle(arr) {
      const a = arr.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },

    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    },

    hint(parent, text) {
      const d = document.createElement('div');
      d.className = 'hint';
      d.textContent = text;
      parent.appendChild(d);
      return d;
    },
  };

  window.App = App;
  window.Util = Util;
})();
