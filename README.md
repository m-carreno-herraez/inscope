# PlayVantage · minijuegos

Web estática (HTML + CSS + JavaScript, sin compilar ni instalar nada) pensada para jugar desde el móvil.
Sin usuarios ni progreso guardado: entras, eliges un juego y juegas.

| Juego   | Qué es                                                            |
|---------|-------------------------------------------------------------------|
| Piano Teretiles | Toca las fichas negras de abajo a arriba sin dejar escapar ninguna |
| LinkeDin | Ventana con enlaces a Queens, Zip, Patches y Tango en linkedin.com  |
| Teretris | Piezas de 4 cuadrados que caen; completa líneas                     |
| 2048    | Desliza y une números iguales                                       |
| Pasapalabra | 6 preguntas por partida (una por categoría), banco de 200           |
| Bloq    | Arrastra bloques en línea recta o en L y junta colores. El tablero siempre tiene 12 casillas libres. Empiezas con 20 puntos, mover cuesta 1 y unir suma según el tamaño (2→1, 3→2, 4→8, 5→32, 6→128…). Tablero aleatorio en cada partida |
| Corre, Tere | Teresa huye de siete perseguidores (uno por nivel). Toca para correr, desliza ↑ para saltar cajas, maletas o cubos y ↓ para agacharte bajo lámparas, plantas colgantes, camisas o ventiladores; si te pillan, cada uno dice su frase |

### LinkeDin

La tarjeta **LinkeDin** abre una ventana con enlaces a los juegos de LinkedIn (Queens, Zip, Patches y Tango);
cada uno se abre en una pestaña nueva o en la app de LinkedIn (`js/linkedin.js`).

Fuera de la app, pero conservados en el proyecto (no se cargan):
- `js/games/flappy.js`: Flappy Lab.
- `js/logic/`: cuatro puzles propios (Coronas, Hilo, Parcelas y Sol y Luna) con generador de tableros de
  solución única, pistas y tres dificultades. Para volver a activarlos, añade sus `<script>` a `index.html`
  (core, `*.engine.js`, `kit.js` y `*.ui.js`).

Los archivos se cargan con `?v=fecha` en `index.html`; cámbialo al publicar cambios para que el navegador
no use copias antiguas.

Junto al título, el botón (+) despliega dos accesos: **Zara** (abre zara.com España) y **Meditación** (respiración guiada:
inspira 4 s, mantén 4 s, suelta 6 s).

## QR

[`qr.png`](qr.png) apunta a https://m-carreno-herraez.github.io/inscope/ — imprímelo o compártelo para que lo escaneen.

## Probarlo en el ordenador

Abre `index.html` con doble clic en el navegador.

## Publicarlo gratis con GitHub Pages

1. Crea un repositorio **público** en GitHub (este es `inscope`).
2. Sube el contenido de esta carpeta:
   ```bash
   git init
   git add .
   git commit -m "PlayVantage: minijuegos"
   git branch -M main
   git remote add origin https://github.com/m-carreno-herraez/inscope.git
   git push -u origin main
   ```
3. En GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   rama `main`, carpeta `/ (root)` → **Save**.
4. Al cabo de 1–2 minutos estará en `https://m-carreno-herraez.github.io/inscope/`.

## Estructura

```
index.html            menú y pantalla de juego
css/style.css         estilos
js/main.js            navegación y utilidades
js/icons.js           iconos de cada juego
js/meditation.js      pantalla de meditación
js/games/*.js         un archivo por juego
js/logic/core.js      utilidades compartidas de los juegos de lógica (azar con semilla)
js/logic/kit.js       estructura común: carpeta, cabecera, botones, cronómetro y victoria
js/logic/*.engine.js  motor de cada puzle (generador, validador y pistas; sin DOM)
js/logic/*.ui.js      interfaz de cada puzle (tablero SVG e interacción)
js/data/questions.js  banco de preguntas de la trivia (añade o edita aquí)
```

Las banderas vienen de flagcdn.com y las siluetas de países del proyecto mapsicon (vía jsDelivr),
así que la trivia necesita conexión a internet.
