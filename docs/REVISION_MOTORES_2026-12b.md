# Revisión de motores y textos · diciembre de 2026 (segunda)

Se revisaron, uno por uno, el motor clásico con sus siete estilos, el radial, las capas, los marcos
y composiciones, y las páginas especiales (crece, misterioso, soluciones, naturaleza, mural y
capítulo). Tres miradas: miles de páginas al azar, láminas motivo a motivo con medida de simetría, y
la geometría comprobada con Wolfram.

## Dibujo

| Motivo | Fallo | Arreglo |
|---|---|---|
| Ecos (experto, varios estilos) | El detalle interior cruzaba los ecos o quedaba pegado a ellos | `echoGuard`: quita el detalle que pasaría a menos de 1,35 mm, por familias completas |
| Seigaiha, facetas | Ecos sobre contornos que ya eran concéntricos | `noEcho` |
| Rizo | Las roscas vecinas se montaban | El radio lo limita la distancia entre centros |
| Abanico | Una raya suelta, sólo a un lado | Fuera |
| Onda (`scallop`) | La base del arco interior cortaba el aro; puntos sobre la pared | Nace del aro; puntos en el hueco |
| Triángulo | En bandas altas el interior se salía del exterior; hueco abierto | Separación real entre lados; contorno cerrado |
| Rombo | El rombo pequeño quedaba sin cerrar | Cerrado |
| Zigzag | Líneas interiores con otra pendiente: se cruzaban | Una sola, paralela, si cabe |
| Teselado | Vértices en polares: fuera de los lados | Puntos medios reales |
| Trenza y lacería | Nudos negros en los quiebros; puntos y rombos sobre la cinta | Distancia real al eje (`braidGap`) |
| Eslabones | En bandas altas no llegaban a tocarse | Se dobla el conteo mientras quepa el ojo |

`STYLE_GRAMMAR_VERSION` pasa a 4: un proyecto guardado antes conserva sus ajustes, pero sus páginas
se redibujan (la app ya lo avisa).

## Flujo

- El collage 2×2 y 3×3 perdía el espirógrafo (radial) y la foto (capas). Ahora usa `runGenerator`,
  como la página suelta.
- Las guías arrancan arriba, como los pétalos. Antes no coincidían con ellos con 6, 10, 14… pétalos.
- «Carta» medía 216×279 mm; ahora 215,9×279,4, la misma hoja que 8.5×11 in.

## Textos

- Página de derechos en español: «puede reproducirse, almacenarse […] o transmitida» →
  «puede reproducirse, almacenarse […] ni transmitirse en ninguna forma ni por ningún medio».
- Los títulos de los temas decían «Mándalas» y el resto del libro «Mandalas». Las dos grafías son
  correctas; se unifica sin tilde.
- Plurales «(s)», «(es)», «(n)» sustituidos por la forma que corresponde.
- Avisos que nombraban sitios inexistentes: «paso 6» → «Revisar y crear»; «Mis imágenes» →
  «Imágenes»; «Cargar» → «Añadir».

## Medidas (`npm run bench:estilos`, media antes → después)

| Nivel, motor clásico | Mejora mayor | Cambio menor |
|---|---|---|
| Adulto | geométrico 88,4 → 90,5 | yantra 87,1 → 87,3 |
| Experto | sashiko 40,0 → 50,3 | azteca 45,1 → 44,9 |

Páginas flojas del libro «más vendidos» en experto: 77 → 71 de 80. Capas en experto baja entre
uno y dos puntos en seis de los siete estilos. El nivel experto sigue muy por debajo del adulto: es denso a
propósito, y la nota mide facilidad para colorear.

## Comprobado y sin comprobar

- 160 pruebas; 7 nuevas en `tests/motores.test.mjs`.
- 3.090 páginas al azar de todos los motores, sin errores ni valores inválidos.
- Libro completo en español y en inglés en Chromium, sin errores de consola.
- Sin comprobar: Safari, Firefox, Android e impresión en papel.
