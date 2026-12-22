# Revisión de los tres motores (diciembre 2026)

Medido sobre 252 páginas (7 niveles, 7 estilos, varias semillas), dibujadas y analizadas píxel a píxel.
«Astillas» = porcentaje de huecos demasiado finos para colorear. Media en nivel adulto y peor caso de todos los niveles.

| Motor | Astillas antes → después | Línea negra más gruesa | Tinta más cercana al corte (margen fijado 10 mm) |
|---|---|---|---|
| Radial | 52 % → 13 % | 8,3 → 3,0 mm | 6,3 → 10 mm |
| Capas | 41 % → 9 % | 3,8 → 3,6 mm | 9,5 → 10 mm |
| Clásico | 40 % → 26 % | 3,0 → 3,0 mm | 10 → 10 mm |

## Radial (`mandalaRadial.js`, reescrito)
Una flor: filas de pétalos que se tapan, pintadas de fuera adentro con relleno blanco. Los vecinos comparten
pared. «Simetría de espejo» apagada = remolino. «Forma del pétalo» = punta o redondo. El espirógrafo va en su propio medallón.

## Capas (`mandalaLayers.js`, reescrito sobre los motivos del clásico)
Capa 1 = núcleo; 2–8 = anillos. La intensidad es el grosor; a cero, el anillo desaparece. Cada anillo recibe un
grosor mínimo coloreable y el resto se reparte; si no caben todos, se omite el de menor intensidad. La foto va en
un medallón blanco cuyo tamaño es «Intensidad de la capa».

## Clásico y páginas especiales
- Aros que cruzaban la base de los pétalos: ahora la tapan.
- Azteca: la corona de rayos ya no sale girada. Yantra: las puertas del recinto son un trazo cerrado y el mandala no las toca.
- Zarcillo (celta, islámico): el tallo doble se cerraba en una mancha; ahora es una línea con hojas.
- Trama «sol»: medallón en el centro, donde las líneas convergían en negro. Marco «esquinas»: cuarto de flor cerrado.

## Controles
«Espacio», «Densidad», «Área mínima» y «Simplificación» no estaban conectados: se movían sin efecto. Ya lo están.
Se ocultan los que un motor no usa.

## Límites
En nivel experto quedan más huecos finos (Capas 30 %, Clásico 44 %): parte son restos de menos de 0,2 mm² en las
uniones de líneas, que la medida también cuenta.
