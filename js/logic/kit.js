/* Juegos de lógica — estructura común: carpeta en el menú, cabecera con objetivo y
   dificultad, progreso, tablero centrado, botones (reiniciar, deshacer, pista, nuevo,
   reglas), cronómetro y victoria. Cada juego aporta su motor y su interfaz con create(ctx). */
(function () {
  const FOLDER = 'logica';
  const DIFF_LABEL = { facil: 'Fácil', medio: 'Medio', dificil: 'Difícil' };
  const prefs = {};   // dificultad elegida por juego (solo durante la visita)
  const fmt = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  const ico = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const TOOLS = [
    ['restart', 'Reiniciar', ico('<path d="M4 12a8 8 0 1 0 2.4-5.7"/><path d="M4 4v4.5h4.5"/>')],
    ['undo', 'Deshacer', ico('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>')],
    ['hint', 'Pista', ico('<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>')],
    ['new', 'Nuevo', ico('<rect x="4" y="4" width="16" height="16" rx="3.5"/><circle cx="9" cy="9" r="1.2" fill="currentColor"/><circle cx="15" cy="15" r="1.2" fill="currentColor"/><circle cx="15" cy="9" r="1.2" fill="currentColor"/><circle cx="9" cy="15" r="1.2" fill="currentColor"/>')],
    ['help', 'Reglas', ico('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2.2-2.4 3.7"/><circle cx="12" cy="17.2" r=".6" fill="currentColor"/>')],
  ];

  const Kit = {
    FOLDER,

    /* Registra un juego de lógica dentro de la carpeta. */
    register(def) {
      App.register({
        id: def.id, name: def.name, icon: def.icon, colors: def.colors, howto: def.howto,
        group: FOLDER, scoreLabel: 'tiempo',
        start: (api) => Kit.run(def, api),
      });
    },

    /* Coordenadas de un evento en unidades del viewBox del svg. */
    point(svg, e, vw, vh) {
      const r = svg.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * vw, y: ((e.clientY - r.top) / r.height) * vh };
    },

    /* Crea el svg del tablero con un viewBox en unidades de casilla. */
    svg(parent, vw, vh) {
      const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      s.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
      parent.appendChild(s);
      return s;
    },

    /* Interruptor para opciones extra (debajo del tablero). */
    toggle(ctx, label, on, onChange) {
      const b = document.createElement('button');
      b.className = 'lg-toggle' + (on ? ' on' : '');
      b.setAttribute('role', 'switch');
      b.setAttribute('aria-checked', on);
      b.innerHTML = `<i></i><span>${label}</span>`;
      b.onclick = () => {
        on = !on;
        b.classList.toggle('on', on);
        b.setAttribute('aria-checked', on);
        onChange(on);
      };
      ctx.extra.appendChild(b);
      return b;
    },

    run(def, api) {
      const diff = prefs[def.id] || 'medio';
      const wrap = document.createElement('div');
      wrap.className = 'lg-wrap lg-' + def.id;
      wrap.innerHTML = `
        <div class="lg-head">
          <p class="lg-desc">${def.desc}</p>
          <div class="lg-diff" role="group" aria-label="Dificultad">${Object.keys(DIFF_LABEL)
            .map((d) => `<button data-d="${d}" class="${d === diff ? 'on' : ''}">${DIFF_LABEL[d]}</button>`).join('')}</div>
        </div>
        <div class="lg-status"><span class="lg-progress"></span><span class="lg-msg"></span></div>
        <div class="lg-area"><div class="lg-board"></div></div>
        <div class="lg-extra"></div>
        <div class="lg-tools">${TOOLS.map(([a, label, svg]) => `<button class="lg-tool" data-a="${a}">${svg}<span>${label}</span></button>`).join('')}</div>`;
      api.stage.appendChild(wrap);
      const q = (s) => wrap.querySelector(s);
      const area = q('.lg-area'), board = q('.lg-board'), msgEl = q('.lg-msg'), progEl = q('.lg-progress');

      // El tablero es siempre cuadrado y ocupa el espacio libre
      const fit = () => board.style.setProperty('--bs', Math.floor(Math.min(area.clientWidth, area.clientHeight, 540)) + 'px');
      const ro = new ResizeObserver(fit);
      ro.observe(area);
      fit();

      let secs = 0, paused = false, done = false, hints = 0, flashT = null, later = null;
      let status = { text: '', kind: '' };
      api.setScore(fmt(0));
      const timer = setInterval(() => { if (!paused && !done) { secs++; api.setScore(fmt(secs)); } }, 1000);
      const showMsg = (text, kind) => { msgEl.textContent = text || ''; msgEl.className = 'lg-msg' + (kind ? ' ' + kind : ''); };

      const ctx = {
        diff,
        rand: LogicCore.rng(LogicCore.seed()),
        board,
        extra: q('.lg-extra'),
        get done() { return done; },
        progress(t) { progEl.textContent = t; },
        // Mensaje persistente (errores); se muestra cuando no hay uno temporal
        status(text, kind = 'error') {
          status = { text, kind };
          if (!flashT && !done) showMsg(text, kind);
        },
        // Mensaje temporal (pistas, avisos)
        flash(text, kind = 'info', ms = 2600) {
          if (done) return;
          clearTimeout(flashT);
          showMsg(text, kind);
          flashT = setTimeout(() => { flashT = null; showMsg(status.text, status.kind); }, ms);
        },
        win() {
          if (done) return;
          done = true;
          board.classList.add('lg-won');
          clearTimeout(flashT);
          showMsg('¡Resuelto!', 'ok');
          // Se calcula al final para contar también la pista que completa el tablero
          later = setTimeout(() => {
            const M = App.MESSAGES, list = hints === 0 ? M.bien : hints <= 2 ? M.casiBien : M.regular;
            const title = list[Math.floor(Math.random() * list.length)];
            const txt = `${DIFF_LABEL[diff]} · ${hints === 0 ? 'sin pistas' : hints === 1 ? '1 pista' : hints + ' pistas'}`;
            api.end(fmt(secs), txt, title);
          }, 1100);
        },
      };

      const game = def.create(ctx);
      const act = {
        restart: () => game.reset(),
        undo: () => { if (!game.undo()) ctx.flash('No hay nada que deshacer'); },
        hint: () => { if (game.hint()) hints++; },
        new: () => App.restart(),
        help: () => { paused = true; api.howto(() => { paused = false; }); },
      };
      wrap.querySelectorAll('.lg-tool').forEach((b) => {
        b.onclick = () => {
          const a = b.dataset.a;
          if (done && a !== 'new' && a !== 'help') return;
          act[a]();
        };
      });
      wrap.querySelectorAll('.lg-diff button').forEach((b) => {
        b.onclick = () => {
          if (b.dataset.d === diff) return;
          prefs[def.id] = b.dataset.d;
          App.restart();
        };
      });

      return {
        destroy() {
          clearInterval(timer);
          clearTimeout(flashT);
          clearTimeout(later);
          ro.disconnect();
          if (game.destroy) game.destroy();
        },
      };
    },
  };

  // Tarjeta del menú principal que abre la ventana con los cuatro juegos
  App.register({ id: FOLDER, folder: true, name: 'Lógica', icon: ICONS.logica, colors: ['#5cc8e6', '#3d5bd9'] });

  window.LogicKit = Kit;
})();
