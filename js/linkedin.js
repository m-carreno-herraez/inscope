/* LinkeDin — tarjeta del menú que abre una ventana con enlaces a los juegos de LinkedIn.
   Los puzles propios (js/logic/) se conservan en el proyecto, pero no se cargan. */
(function () {
  const FOLDER = 'linkedin';
  App.register({ id: FOLDER, folder: true, name: 'LinkeDin', icon: ICONS.logica, colors: ['#5cc8e6', '#3d5bd9'] });

  const LINKS = [
    { id: 'li-queens', name: 'Queens', href: 'https://www.linkedin.com/games/queens/', icon: ICONS.coronas, colors: ['#b78bff', '#7a3fe0'] },
    { id: 'li-zip', name: 'Zip', href: 'https://www.linkedin.com/games/zip/', icon: ICONS.hilo, colors: ['#ffa36b', '#ef5a2a'] },
    { id: 'li-patches', name: 'Patches', href: 'https://www.linkedin.com/games/patches/', icon: ICONS.parcelas, colors: ['#4fd6a8', '#13936b'] },
    { id: 'li-tango', name: 'Tango', href: 'https://www.linkedin.com/games/tango/', icon: ICONS.solyluna, colors: ['#ffc24d', '#6a5ae0'] },
  ];
  LINKS.forEach((l) => App.register({ ...l, group: FOLDER }));
})();
