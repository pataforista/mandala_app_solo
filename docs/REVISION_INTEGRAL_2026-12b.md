# Segunda revisión integral: descargas, uso sin conexión y facilidad de uso (22 dic 2026)

Continúa `REVISION_INTEGRAL_2026-12.md`. Las 135 pruebas pasaban al empezar: estos fallos no estaban cubiertos.

| # | Fallo | Corrección |
|---|---|---|
| 1 | «PDF de esta página» era **otro dibujo** (se generaba en un cuadrado de ~170 mm), sin la foto del motor de capas, sin el collage. | `designSvg()` es la única vía para vista previa, SVG, PNG y PDF de página completa. |
| 2 | SVG y PNG salían en calidad baja si la vista previa estaba en baja. | Las descargas usan siempre calidad alta. |
| 3 | La interfaz pedía 255 archivos a un CDN y la caché guardaba 50: sin conexión podía no arrancar. | Shoelace (sólo lo usado, 270 KB), iconos y fuentes en `vendor/`; service worker propio, sin Workbox. |
| 4 | «Sorpréndeme» no cambiaba composición ni marco, y 20 de 40 diseños salían «flojos». | Cambia lo que anuncia, conserva la dificultad y prueba hasta 5 diseños: 40 de 40 «buenos». |
| 5 | El primer cambio y abrir un favorito no se podían deshacer. | Ambos entran en el historial. |
| 6 | Con pétalos impares la pantalla decía 9 y se dibujaban 10. | El control va de 2 en 2. |
| 7 | Enlaces y proyectos con valores inválidos (99999 pétalos) se aceptaban. | `sanitizeState()`. |
| 8 | Tras recargar un libro sin ilustraciones, «Guardar» creaba un proyecto duplicado. | El proyecto abierto se recuerda en la pestaña. |
| 9 | Con otro motor en «Diseñar», el libro perdía los capítulos sin avisar. | El libro no depende de ese motor. |
| 10 | Esc cerraba el aviso de progreso y la exportación seguía oculta; «Cancelar» no paraba el PDF de página. | Esc no lo cierra; «Cancelar» funciona en las distribuciones de varios mandalas. |
| 11 | De una foto grande sólo se usaban los 512 px centrales. | La foto se escala hasta cubrir el cuadro. |

Facilidad de uso: favoritos con miniatura completa, confirmación al borrar y acceso por teclado; botón «Cambiar al motor
Clásico» en «Imágenes»; aviso si una foto no se puede abrir; cabecera móvil en dos filas; barra «Crear libro» en una fila.

## Mantenimiento

Tras usar un componente o icono nuevo de Shoelace: `npm run vendor`. Tras cualquier cambio: `npm run sw:rev`.
Las pruebas fallan si falta alguno de los dos.

## Sigue abierto

- Safari y Android reales: sin probar (sólo Chromium).
- Las distribuciones dúo, trío y collage adaptan el diseño a cuadrados: no son copia exacta de la vista previa (la app lo dice).
- Los motores «Radial» y «Modular» siguen por debajo del clásico en facilidad para colorear.
  (Resuelto: ver `REVISION_MOTORES_2026-12.md`.)

## Repaso final

El service worker guardaba respuestas redirigidas: en alojamientos que redirigen `index.html` a `/` (Cloudflare Pages) la app no
abría sin conexión. Corregido y probado, también al actualizar desde la versión con Workbox. Barrido de 307 estados de los
controles sin errores.

## Tercer repaso

| Fallo | Corrección |
|---|---|
| «Mandala que crece»: las etapas podían ser páginas idénticas (la banda añadida era un «respiro» liso) o casi iguales. | `growthSteps()` reparte el crecimiento visible y nunca acaba una etapa en una banda lisa. Los libros con esta secuencia cambian en esas páginas. |
| Los cambios de «Revisar páginas» se perdían al recargar. | Se guardan en la pestaña y se recuperan si el libro es el mismo. |
| Selectores y botones de cada imagen sin nombre para lectores de pantalla. | `aria-label` con el número de imagen. |

Medido sin fallos: margen real del PDF 6,7 mm (KDP exige 6,4), PDF sin fuentes sin incrustar, carga en 1,3 s con la CPU a un cuarto.

## Interfaz y flujo

- **Libro KDP:** la hoja grande enseña las páginas reales del libro (`bookPreview` en `js/app.js`), con flechas, «Cambiar» y salto a la
  página extra que se acaba de tocar. Comprobado contra el PDF en cuatro páginas: sin diferencias.
- **Libro KDP:** «Barajar los dibujos» se puede revertir; una miniatura de «Editar páginas» abre esa página en grande.
- **Diseñar:** «Sorpréndeme» y «Otro dibujo» arriba; «Plantilla» pasa a «Trazo y detalle»; botón directo al libro.
- **Imágenes:** la lista propia va antes que la biblioteca; los controles que necesitan imágenes no salen sin ellas.
- **Vista previa:** la tarjeta inferior ya no tapa la hoja; con zoom, el dibujo se arrastra.
- La pestaña abierta se conserva al recargar y cada pestaña empieza por arriba.
