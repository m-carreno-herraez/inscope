/* Trivia — 6 preguntas aleatorias, 4 opciones cada una.
   Cada partida trae una pregunta de cada categoría, en orden aleatorio. */
(function () {
  const PER_GAME = 6;
  const FLAG_URL = (c) => `https://flagcdn.com/w320/${c}.png`;
  const SHAPE_URL = (c) => `https://cdn.jsdelivr.net/gh/djaiss/mapsicon@master/all/${c}/vector.svg`;

  // Solo en memoria (se olvida al cerrar la página): evita repetir preguntas
  // en partidas seguidas dentro de la misma visita.
  const seen = new Set();

  function pickQuestions() {
    const all = window.TRIVIA_QUESTIONS.map((q, id) => ({ id, q }));
    const byCat = {};
    for (const it of all) (byCat[it.q[0]] = byCat[it.q[0]] || []).push(it);
    const cats = Util.shuffle(Object.keys(byCat));
    const picked = [];
    for (const cat of cats) {
      let pool = byCat[cat].filter((it) => !seen.has(it.id));
      if (!pool.length) {               // categoría agotada: se reinicia
        byCat[cat].forEach((it) => seen.delete(it.id));
        pool = byCat[cat];
      }
      picked.push(pool[Math.floor(Math.random() * pool.length)]);
    }
    // Si algún día hay menos de 6 categorías, se completa con preguntas al azar.
    for (const it of Util.shuffle(all)) {
      if (picked.length >= PER_GAME) break;
      if (!picked.includes(it)) picked.push(it);
    }
    return picked.slice(0, PER_GAME).map((it) => {
      seen.add(it.id);
      const [cat, text, correct, ...wrong] = it.q;
      const meta = window.TRIVIA_CATEGORIES[cat];
      const isImg = cat === 'banderas' || cat === 'formas';
      return {
        cat, meta, correct,
        text: isImg ? meta.prompt : text,
        img: cat === 'banderas' ? FLAG_URL(text) : cat === 'formas' ? SHAPE_URL(text) : null,
        imgKind: cat === 'banderas' ? 'flag' : 'shape',
        options: Util.shuffle([correct, ...wrong]),
      };
    });
  }

  App.register({
    id: 'trivia',
    name: 'Pasapalabra',
    icon: ICONS.trivia,
    colors: ['#2fd39a', '#139a6e'],
    tiers: [2, 4, 5],   // aciertos: muy mal < 2 ≤ regular < 4 ≤ casi bien < 5 ≤ bien
    howto: { big: 'Responde 6 preguntas', lines: ['Elige la respuesta correcta entre las 4 opciones', 'Historia, banderas, mapas, cine, música y moda'] },

    start(api) {
      const qs = pickQuestions();
      // Precarga de imágenes
      qs.forEach((q) => { if (q.img) new Image().src = q.img; });

      const wrap = document.createElement('div');
      wrap.className = 'tv-wrap';
      api.stage.appendChild(wrap);
      // La trivia necesita poder hacer scroll en pantallas pequeñas.
      api.stage.style.touchAction = 'pan-y';

      let i = 0, score = 0, timer = null;
      const results = [];

      const render = () => {
        const q = qs[i];
        const progress = qs.map((_, k) =>
          `<i class="${k < i ? (results[k] ? 'ok' : 'ko') : k === i ? 'cur' : ''}"></i>`).join('');
        wrap.innerHTML = `
          <div class="tv-progress">${progress}</div>
          <span class="tv-cat">${q.meta.icon} ${q.meta.label} · ${i + 1}/${qs.length}</span>
          <div class="tv-q"></div>
          ${q.img ? `<div class="tv-img ${q.imgKind}"><img alt=""></div>` : ''}
          <div class="tv-opts"></div>`;
        wrap.querySelector('.tv-q').textContent = q.text;
        if (q.img) {
          const img = wrap.querySelector('.tv-img img');
          img.src = q.img;
          img.onerror = () => { img.replaceWith(Object.assign(document.createElement('span'), { textContent: 'No se pudo cargar la imagen (¿sin conexión?)' })); };
        }
        const opts = wrap.querySelector('.tv-opts');
        q.options.forEach((o) => {
          const b = document.createElement('button');
          b.className = 'tv-opt';
          b.textContent = o;
          b.onclick = () => answer(b, o);
          opts.appendChild(b);
        });
        wrap.scrollTop = 0;
      };

      const answer = (btn, option) => {
        const q = qs[i];
        const buttons = [...wrap.querySelectorAll('.tv-opt')];
        buttons.forEach((b) => (b.disabled = true));
        const ok = option === q.correct;
        results[i] = ok;
        if (ok) { score++; api.setScore(score); btn.classList.add('ok'); }
        else {
          btn.classList.add('ko');
          buttons.find((b) => b.textContent === q.correct).classList.add('ok');
        }
        if (navigator.vibrate && !ok) navigator.vibrate(120);
        timer = setTimeout(() => {
          i++;
          if (i < qs.length) render();
          else finish();
        }, ok ? 900 : 1700);
      };

      const finish = () => {
        wrap.innerHTML = '';
        api.end(score, `${score}/${qs.length} aciertos`);
      };

      render();
      return {
        destroy() {
          clearTimeout(timer);
          api.stage.style.touchAction = '';
        },
      };
    },
  });
})();
