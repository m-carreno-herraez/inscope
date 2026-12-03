# PlayVantage · 6 minijuegos

Web estática (HTML + CSS + JavaScript, sin compilar ni instalar nada) pensada para jugar desde el móvil.
Sin usuarios ni progreso guardado: entras, eliges un juego y juegas.

| Juego   | Qué es                                                            |
|---------|-------------------------------------------------------------------|
| Teclas  | Toca las fichas negras de abajo a arriba sin dejar escapar ninguna |
| Aleteo  | Toca para volar y esquiva probetas, pipetas y matraces              |
| Apilar  | Piezas de 4 cuadrados que caen; completa líneas                     |
| 2048    | Desliza y une números iguales                                       |
| Trivia  | 6 preguntas por partida (una por categoría), banco de 200           |
| Bloq    | Arrastra bloques y junta colores. Empiezas con 20 puntos, mover cuesta 1 y unir suma según el tamaño (2→1, 3→2, 4→8, 5→32, 6→128…). Tablero aleatorio en cada partida |

## Probarlo en el ordenador

Abre `index.html` con doble clic en el navegador.

## Publicarlo gratis con GitHub Pages

1. Crea un repositorio **público** en GitHub (este es `inscope`).
2. Sube el contenido de esta carpeta:
   ```bash
   git init
   git add .
   git commit -m "PlayVantage: 6 minijuegos"
   git branch -M main
   git remote add origin https://github.com/m-carreno-herraez/inscope.git
   git push -u origin main
   ```
3. En GitHub: **Settings → Pages → Build and deployment → Source: Deploy from a branch**,
   rama `main`, carpeta `/ (root)` → **Save**.
4. Al cabo de 1–2 minutos estará en `https://m-carreno-herraez.github.io/inscope/`.
5. Abre esa URL y pulsa el botón del **QR** (arriba a la derecha) para que otros lo escaneen.

## Estructura

```
index.html            menú y pantalla de juego
css/style.css         estilos
js/main.js            navegación, QR y utilidades
js/games/*.js         un archivo por juego
js/data/questions.js  banco de preguntas de la trivia (añade o edita aquí)
```

Las banderas vienen de flagcdn.com y las siluetas de países del proyecto mapsicon (vía jsDelivr),
así que la trivia necesita conexión a internet.
