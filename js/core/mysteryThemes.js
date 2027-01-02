// js/core/mysteryThemes.js
// Temas de las figuras ocultas del mandala misterioso. Una figura puede estar en varios.
const list = (s) => s.split(" ");

export const MYSTERY_THEMES = {
  animales: list("gato gatito perro conejo oso panda koala zorro raton leon elefante rana pollito pinguino ballena buho caballo jirafa colibri pez mariposa pajaro pulpo caracol abeja catarina cerdito vaca oveja gallo pato cangrejo tortuga medusa tiburon estrellamar ajolote libelula escarabajo oruga hormiga arana mantis saltamontes luciernaga ciervolac polilla escorpion avispa llama cebra ciervo camello bisonte cocodrilo lagarto ibis"),
  naturaleza: list("cactus girasol seta maceta arbol flor hoja pino tulipan trebol manzana montana mariposa caracol abeja catarina colibri rana bellota bambu rosa monstera ola palmera montanas bonsai nopal cempasuchil libelula escarabajo oruga hormiga arana mantis saltamontes luciernaga ciervolac polilla escorpion avispa llama cebra ciervo camello bisonte cocodrilo lagarto ibis fresa regadera"),
  insectos: list("mariposa abeja catarina caracol libelula escarabajo oruga hormiga arana mantis saltamontes luciernaga ciervolac polilla escorpion avispa"),
  mar: list("ballena pez pulpo cangrejo tortuga medusa tiburon estrellamar concha sirena submarino faro ola ancla barco"),
  fantasia: list("trex triceratops brontosaurio estegosaurio dinohuevo dragon unicornio sirena corona varita castillo pocion"),
  tarot: list("gatomago solmistico lunaestrella lunacara estrellita bola sombrero calaverita copa reloj llave vela ojo corazon estrella luna buho gato triluna espada balanza torre chistera flechado rueda rosavientos brindis orbitas leonperfil corona diamante"),
  cielo: list("nube lluvia arcoiris lunacara estrellita solmistico lunaestrella sol luna estrella gota montana saturno cohete ovni avion estrellafugaz planeta globoaero telescopio paraguas nubeluna"),
  monstruos: list("fantasma monstruo alien pulpo calaverita ovni peludo nubemonstruo dienton cornudo trisojos"),
  fiestas: list("regalo pastel globo calabaza muneco arbolnavidad baston estrellita nota calaverita fantasma corazon"),
  mexico: list("nopal chile sombrerocharro maracas ajolote cempasuchil calaverita aguacate cactus colibri"),
  dulces: list("pera donut taza magdalena sandia manzana lazo corazon helado paleta pizza hamburguesa cafe aguacate cereza zanahoria chile pastel fresa tetera"),
  objetos: list("casa barco ancla campana torre_eiffel ubicacion llave vela maceta taza paraguas libro foco nota diamante coche tren bici submarino globoaero faro tienda telescopio regadera tetera"),
};

export const MYSTERY_THEME_NAMES = {
  animales: "Animalitos",
  naturaleza: "Naturaleza",
  insectos: "Insectos y bichitos",
  mar: "Mar",
  fantasia: "Dinosaurios y fantasía",
  tarot: "Tarot místico",
  cielo: "Cielo y clima",
  monstruos: "Monstruitos",
  fiestas: "Fiestas",
  mexico: "México",
  dulces: "Dulces y antojos",
  objetos: "Objetos y viajes",
};

/** Figuras entre las que se reparte un libro: las del tema o, sin tema conocido, todas (`all`). */
export const mysteryPool = (theme, all) => (MYSTERY_THEMES[theme] ? all.filter((k) => MYSTERY_THEMES[theme].includes(k)) : all.slice());

// Tandas del catálogo (cuántas figuras había al cerrar cada una). El orden de la serie se baraja
// dentro de cada tanda: añadir figuras al final no cambia los volúmenes ya publicados.
const BATCHES = [41, 78];

const hash = (s) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/**
 * Figuras del volumen `volume` (1, 2, …) de una serie con `count` misteriosos por libro: tramos
 * consecutivos de un orden fijo, sin repetir mientras volume × count no pase del total del tema.
 */
export function seriesShapes(theme, all, volume, count) {
  const batch = (k) => BATCHES.filter((end) => all.indexOf(k) >= end).length;
  const order = mysteryPool(theme, all).sort((a, b) => batch(a) - batch(b) || hash(a) - hash(b));
  const from = ((volume - 1) * count) % order.length;
  return [...order.slice(from), ...order.slice(0, from)];
}
