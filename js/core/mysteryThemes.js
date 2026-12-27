// js/core/mysteryThemes.js
// Temas de las figuras ocultas del mandala misterioso. Una figura puede estar en varios.
const list = (s) => s.split(" ");

export const MYSTERY_THEMES = {
  animales: list("gato gatito perro conejo oso panda koala zorro raton leon elefante rana pollito pinguino ballena buho caballo jirafa colibri pez mariposa pajaro pulpo caracol abeja catarina"),
  naturaleza: list("cactus girasol seta maceta arbol flor hoja pino tulipan trebol manzana montana mariposa caracol abeja catarina colibri rana"),
  tarot: list("gatomago solmistico lunaestrella lunacara estrellita bola sombrero calaverita copa reloj llave vela ojo corazon estrella luna buho gato"),
  cielo: list("nube lluvia arcoiris lunacara estrellita solmistico lunaestrella sol luna estrella gota montana saturno cohete ovni avion"),
  monstruos: list("fantasma monstruo alien pulpo calaverita ovni"),
  dulces: list("pera donut taza magdalena sandia manzana lazo corazon"),
  objetos: list("casa barco ancla campana torre_eiffel ubicacion llave vela maceta taza"),
};

/** Figuras entre las que se reparte un libro: las del tema o, sin tema conocido, todas (`all`). */
export const mysteryPool = (theme, all) => (MYSTERY_THEMES[theme] ? all.filter((k) => MYSTERY_THEMES[theme].includes(k)) : all.slice());
