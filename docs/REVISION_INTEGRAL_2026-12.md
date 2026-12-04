# Revisión integral: motores, libro e interfaz (4 dic 2026)

**Pregunta.** ¿Qué partes de la app funcionan por completo, de los motores a la interfaz?
**Respuesta corta.** Todo el recorrido principal funciona. Se corrigieron cuatro defectos de
interfaz; quedan riesgos menores, listados al final.

## Cómo se revisó

- `npm run check`: 133 pruebas (130 al empezar + 3 nuevas), todas pasan; revisiones del service worker al día.
- `npm run e2e`: libro de 28 mandalas en español e inglés, 106 páginas, «Listo para KDP», ninguna floja, sin errores de consola.
- `scripts/bench-book.mjs 2 50 KDP_8_5x11 adulto`: media 85,2 y 84,6/100, mínimo 73–74, 0 flojas, 0 gemelas
  (noviembre: 82,6–83,1).
- Barrido de interfaz en Chromium (Playwright) que pulsa cada control: 7 botones del lienzo, 10 selectores con
  todas sus opciones (56 combinaciones), descargas SVG/PNG/PDF y las 5 distribuciones de PDF, compartir, favoritos,
  proyectos (guardar, abrir, exportar, importar), 9 paquetes de figuras, subida de imagen en 3 modos, 8 temas,
  5 públicos, medidas para Canva, arte de portada, revisión de páginas, creación y cancelación del libro, y vista
  móvil de 390 px. Resultado final: 76/76 pasos sin error.

## Defectos corregidos

| # | Defecto | Efecto | Corrección | Guardia |
|---|---|---|---|---|
| 1 | Favoritos cargaban `idb-keyval` desde jsDelivr en el primer uso. | Sin red (o con el CDN bloqueado) «Guardar» y «Mis favoritos» fallaban. | `js/core/storage.js` usa IndexedDB nativo sobre la misma base (`keyval-store`/`keyval`): los favoritos ya guardados se conservan. | `tests/hardening.test.mjs`: guarda, lee y borra; falla si vuelve un `import()` de red. |
| 2 | `showToast` metía el mensaje como HTML y la lista de proyectos insertaba el nombre sin escapar. | Un proyecto `.json` ajeno con un nombre como `<img onerror=…>` ejecutaba código al importarlo. | El aviso se arma con nodos de texto; nombre, páginas, tema e id del proyecto pasan por `escapeXml`. | Misma prueba: `showToast` sin `innerHTML`, nombre escapado. |
| 3 | «Copiar medidas para Canva» llamaba a `navigator.clipboard` sin comprobarlo. | En `http://` de red local o navegadores viejos el botón rompía con un error de página y no avisaba. | Función `copyText` con respaldo clásico (textarea); la usan Canva y «Compartir». Aviso de éxito visible. | La prueba falla si algo toca el portapapeles fuera de `copyText`. |
| 4 | En pantallas ≤ 900 px la tarjeta «Diseño nº · Facilidad» tapaba el pie de la hoja. | En móvil no se veía el borde inferior del diseño. | Reserva de 60 px bajo la vista previa. | Revisión visual (captura a 390 px). |

## Segunda tanda (mismo día)

| # | Defecto | Corrección | Guardia |
|---|---|---|---|
| 5 | jsPDF venía de cdnjs: sin red en el primer uso no salía ningún PDF. | `vendor/jspdf-2.5.1.umd.min.js` (356 KB, licencia MIT) en el repositorio y en el precache del service worker. | `tests/hardening.test.mjs`: falla si `index.html` vuelve a pedirlo a un CDN o si falta en el precache. |
| 6 | En móvil los controles de zoom tapaban la esquina superior de la hoja. | En ≤ 768 px se apilan en columna, pegados al borde. | Revisión visual a 390 px. |
| 7 | «Guardar mis imágenes procesadas» guardaba también las figuras de los paquetes de la app: ~60 MB con todos cargados. | Las figuras de paquetes se marcan `fromLibrary` y no se exportan; el aviso dice cuántas se dejaron fuera. Con todos los paquetes y 3 imágenes propias: 806 KB. | Misma prueba: los dos cargadores marcan sus figuras y la exportación las filtra. |

## Riesgos que siguen abiertos

1. **Shoelace, Workbox y las fuentes de Google** siguen viniendo de CDN. Shoelace pesa 15 MB en ~2 900 archivos:
   copiarlo entero al repositorio no compensa. Sin red la primera vez, la interfaz no arranca.
2. **Navegadores no probados**: Safari y Android real. Datos insuficientes para afirmar su comportamiento.

bd no está instalado en este entorno: al retomarlo, crear una tarea por riesgo con `bd create` tras `bd search`.
