/* Meditación — ejercicio de respiración guiada con un sol de atardecer.
   Ritmo: inspira 4 s · mantén 4 s · suelta el aire 6 s. */
App.meditation = {
  id: 'meditacion',
  name: 'Meditación',
  noScore: true,

  start(api) {
    const PHASES = [
      { label: 'Inspira', secs: 4, scale: 1 },
      { label: 'Mantén', secs: 4, scale: 1 },
      { label: 'Suelta el aire', secs: 6, scale: 0.62 },
    ];
    const timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    let tick = null;

    const wrap = document.createElement('div');
    wrap.className = 'md-wrap';
    wrap.innerHTML = `
      <div class="md-intro">
        <p class="md-line">¿No aguantas al cliente?</p>
        <p class="md-line">¿No puedes más con tu jefe?</p>
        <p class="md-line md-big">Medita.</p>
        <button class="md-start">Empezar a respirar</button>
      </div>
      <div class="md-breath hidden">
        <div class="md-sun-box"><div class="md-sun"><span class="md-count"></span></div></div>
        <p class="md-label">&nbsp;</p>
        <p class="md-cycles">&nbsp;</p>
        <button class="md-stop">Terminar</button>
      </div>`;
    api.stage.appendChild(wrap);

    // Las frases aparecen una tras otra
    const lines = wrap.querySelectorAll('.md-line, .md-start');
    lines.forEach((el, i) => later(() => el.classList.add('show'), 300 + i * 1300));

    const sun = wrap.querySelector('.md-sun');
    const label = wrap.querySelector('.md-label');
    const count = wrap.querySelector('.md-count');
    const cyclesEl = wrap.querySelector('.md-cycles');
    let cycles = 0;

    const runPhase = (i) => {
      const p = PHASES[i];
      label.textContent = p.label;
      sun.style.transition = `transform ${p.secs}s ease-in-out`;
      sun.style.transform = `scale(${p.scale})`;
      let left = p.secs;
      count.textContent = left;
      clearInterval(tick);
      tick = setInterval(() => { left--; if (left > 0) count.textContent = left; }, 1000);
      later(() => {
        if (i === PHASES.length - 1) {
          cycles++;
          cyclesEl.textContent = cycles === 1 ? '1 respiración' : `${cycles} respiraciones`;
        }
        runPhase((i + 1) % PHASES.length);
      }, p.secs * 1000);
    };

    wrap.querySelector('.md-start').onclick = () => {
      wrap.querySelector('.md-intro').classList.add('hidden');
      wrap.querySelector('.md-breath').classList.remove('hidden');
      sun.style.transform = 'scale(0.62)';
      later(() => runPhase(0), 700);
    };
    wrap.querySelector('.md-stop').onclick = () => App.goHome();

    return {
      destroy() {
        timers.forEach(clearTimeout);
        clearInterval(tick);
      },
    };
  },
};
