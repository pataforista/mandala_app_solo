// js/core/pageTexts.js
// Textos que se imprimen DENTRO de las páginas del libro (rótulos, instrucciones, notas).
// Un solo diccionario por idioma: si un generador escribe texto, lo toma de aquí con
// pageTexts(opts.lang). tests/pageTexts.test.mjs comprueba que un libro en inglés no
// imprime nada en español y que los dos idiomas tienen las mismas claves.
// Los textos de las páginas de venta (título, derechos, bienvenida…) están en BOOK_TEXTS
// de bookTexts.js porque se dibujan en el lienzo, no en el SVG.

const ES = {
  growStage: (stage, of, done) => `Mandala que crece · etapa ${stage} de ${of}${done ? ": completo" : ""}`,
  mysteryFooter: (n, of) => `Misterioso ${n} de ${of} · solución al final`,
  mysteryHint: "Punto (●): color oscuro · Raya (–): color claro. Aparecerá una figura escondida.",
  solutionsTitle: "Soluciones de los mandalas misteriosos",
  solutionLabel: (n, page, shape) => `Misterioso ${n} (pág. ${page}) · ${shape}`,
  shapes: { corazon: "corazón", estrella: "estrella", gato: "gato", mariposa: "mariposa", luna: "luna", pez: "pez", casa: "casita", arbol: "árbol", flor: "flor", hoja: "hoja", gota: "gota", campana: "campana", ancla: "ancla", barco: "barco", pajaro: "pájaro", trebol: "trébol", manzana: "manzana", seta: "hongo", nube: "nube", sol: "sol", perro: "perrito", colibri: "colibrí", caballo: "caballito", jirafa: "jirafa", pino: "pino", tulipan: "tulipán", montana: "sol y montaña", buho: "búho", oso: "osito", saturno: "Saturno", cohete: "cohete", ovni: "ovni", avion: "avión", torre_eiffel: "torre Eiffel", ubicacion: "ubicación", pera: "pera", donut: "dónut", taza: "taza", magdalena: "magdalena", lazo: "lazo", sandia: "sandía", gatito: "gatito sentado", conejo: "conejo", panda: "panda", koala: "koala", zorro: "zorro", raton: "ratón", leon: "león", elefante: "elefante", rana: "ranita", pollito: "pollito", pinguino: "pingüino", ballena: "ballena", cactus: "cactus", girasol: "girasol", maceta: "brote en maceta", caracol: "caracol", abeja: "abeja", catarina: "catarina", lluvia: "nube con lluvia", arcoiris: "arcoíris", lunacara: "luna dormida", estrellita: "estrella feliz", gatomago: "gato mago", solmistico: "el sol", lunaestrella: "luna y estrella", bola: "bola de cristal", sombrero: "sombrero de bruja", calaverita: "calaverita", copa: "copa", reloj: "reloj de arena", llave: "llave", vela: "vela", ojo: "ojo místico", fantasma: "fantasmita", monstruo: "monstruo de un ojo", alien: "marcianito", pulpo: "pulpito", cerdito: "cerdito", vaca: "vaquita", oveja: "ovejita", gallo: "gallo", pato: "patito", cangrejo: "cangrejo", tortuga: "tortuguita", medusa: "medusa", tiburon: "tiburón", estrellamar: "estrella de mar", concha: "concha", trex: "t-rex", triceratops: "triceratops", brontosaurio: "cuello largo", estegosaurio: "estegosaurio", dinohuevo: "dino en huevo", unicornio: "unicornio", dragon: "dragoncito", sirena: "cola de sirena", corona: "corona", varita: "varita mágica", castillo: "castillo", pocion: "poción", regalo: "regalo", pastel: "pastel", globo: "globos", calabaza: "calabaza", muneco: "muñeco de nieve", arbolnavidad: "árbol con estrella", baston: "bastón de caramelo", nopal: "nopal", chile: "chile", sombrerocharro: "sombrero charro", maracas: "maracas", ajolote: "ajolote", cempasuchil: "cempasúchil", coche: "cochecito", tren: "trenecito", bici: "bicicleta", submarino: "submarino", globoaero: "globo aerostático", faro: "faro", tienda: "tienda de campaña", helado: "helado", paleta: "paleta", pizza: "pizza", hamburguesa: "hamburguesa", cafe: "café calientito", aguacate: "aguacate", cereza: "cerezas", zanahoria: "zanahoria", paraguas: "paraguas", libro: "libro abierto", foco: "idea", nota: "nota musical", diamante: "diamante", estrellafugaz: "estrella fugaz", planeta: "planeta feliz", telescopio: "telescopio", bellota: "bellota", bambu: "bambú", rosa: "rosa", monstera: "hoja tropical", ola: "ola", palmera: "palmera", montanas: "montañas nevadas", bonsai: "bonsái", triluna: "triple luna", espada: "espada", balanza: "balanza", torre: "la torre", chistera: "conejo en el sombrero", flechado: "corazón flechado", rueda: "rueda de la fortuna", rosavientos: "estrella de ocho puntas", brindis: "dos copas", orbitas: "el mundo", leonperfil: "la fuerza", peludo: "peludo de un ojo", nubemonstruo: "monstruo nube", dienton: "dientón", cornudo: "cornudo boquiabierto", trisojos: "tres ojos", libelula: "libélula", escarabajo: "escarabajo", oruga: "oruga", hormiga: "hormiga", arana: "araña", mantis: "mantis", saltamontes: "saltamontes", luciernaga: "luciérnaga", ciervolac: "escarabajo ciervo", polilla: "polilla", escorpion: "escorpión", avispa: "avispa", llama: "llama", cebra: "cebra", ciervo: "ciervo", camello: "camello", bisonte: "bisonte", cocodrilo: "cocodrilo", lagarto: "lagarto", ibis: "ibis", fresa: "fresa", regadera: "regadera", tetera: "tetera", nubeluna: "luna en nube" },
  chapter: (n) => `Capítulo ${n}`,
  chapterTitles: { floral: "Jardín de mandalas", celta: "Nudos y trenzas", oriente: "Olas y tramas", arabesco: "Arabescos y vitrales", geometrico: "Geometría sagrada", solar: "Soles y piedras", boho: "Aire boho" },
  muralTile: (name, col, row) => `Mural · hoja ${name} (columna ${col}, fila ${row})`,
  muralUp: (name) => `arriba: ${name}`,
  muralRight: (name) => `derecha: ${name}`,
  muralGuideTitle: "Arma tu mural",
  muralSteps: (n, wCm, hCm) => [
    `1. Colorea las ${n} hojas del mural, en orden o al azar.`,
    "2. Recorta cada hoja por su línea exterior.",
    "3. Únelas por detrás con cinta según este mapa: la letra es la columna y el número la fila.",
    `Tamaño final: ${wCm} × ${hCm} cm.`,
  ],
  nature: {
    girasol: {
      title: "Girasol · el ángulo áureo",
      // @a y @b: las espirales que tiene ESTE dibujo, contadas al dibujarlo (21 y 34, o 34 y 55,
      // según el número de flósculos); @c y @d: el par de Fibonacci siguiente, frecuente en
      // girasoles reales, para no repetir la misma cifra. Dos caracteres, igual que los
      // números: el corte de líneas no cambia al sustituirlos.
      body: "En el modelo clásico del girasol, cada flósculo queda girado unos 137,5° respecto al anterior: el ángulo áureo. Como ese giro nunca se repite exactamente, las semillas se empaquetan casi sin huecos. Busca las espirales que corren en los dos sentidos: en este dibujo hay @a y @b. En los girasoles reales suelen contarse números consecutivos de Fibonacci, como @c y @d, aunque no siempre.",
    },
    estrella: {
      title: "Estrella de mar · simetría de cinco",
      body: "Los equinodermos adultos tienen simetría pentarradial: cinco partes iguales alrededor de un eje. Sus larvas, en cambio, nadan con simetría bilateral, como la nuestra, y se reorganizan durante la metamorfosis. El pequeño círculo fuera del centro, la placa madrepórica, rompe la simetría: comunica con el mar el sistema hidráulico que mueve sus pies, el sistema vascular acuífero.",
    },
    copo: {
      title: "Copo de nieve · simetría de seis",
      body: "El hielo cristaliza en una red hexagonal; por eso los copos estrellados tienen seis brazos. Los brazos crecen casi igual porque viven, al mismo tiempo, los mismos cambios de temperatura y humedad durante la caída: ninguno copia a los otros. Como cada copo atraviesa nubes distintas, es muy improbable encontrar dos iguales.",
    },
    diatomea: {
      title: "Diatomea · un vidrio vivo",
      body: "Las diatomeas son algas de una sola célula que construyen su pared con sílice, el mismo compuesto del vidrio. En las diatomeas céntricas, como esta, los poros forman filas radiales. Ernst Haeckel las dibujó en «Kunstformen der Natur» (1899-1904). Se estima que producen entre una quinta y una cuarta parte del oxígeno de la Tierra.",
    },
  },
};

const EN = {
  growStage: (stage, of, done) => `Growing mandala · stage ${stage} of ${of}${done ? ": complete" : ""}`,
  mysteryFooter: (n, of) => `Mystery ${n} of ${of} · solution at the back`,
  mysteryHint: "Dot (●): dark color · Dash (–): light color. A hidden picture will appear.",
  solutionsTitle: "Mystery mandala solutions",
  solutionLabel: (n, page, shape) => `Mystery ${n} (p. ${page}) · ${shape}`,
  shapes: { corazon: "heart", estrella: "star", gato: "cat", mariposa: "butterfly", luna: "moon", pez: "fish", casa: "house", arbol: "tree", flor: "flower", hoja: "leaf", gota: "drop", campana: "bell", ancla: "anchor", barco: "boat", pajaro: "bird", trebol: "clover", manzana: "apple", seta: "mushroom", nube: "cloud", sol: "sun", perro: "dog", colibri: "hummingbird", caballo: "horse", jirafa: "giraffe", pino: "pine tree", tulipan: "tulip", montana: "sun and mountain", buho: "owl", oso: "bear", saturno: "Saturn", cohete: "rocket", ovni: "UFO", avion: "airplane", torre_eiffel: "Eiffel Tower", ubicacion: "location pin", pera: "pear", donut: "doughnut", taza: "cup", magdalena: "cupcake", lazo: "bow", sandia: "watermelon slice", gatito: "sitting kitten", conejo: "bunny", panda: "panda", koala: "koala", zorro: "fox", raton: "mouse", leon: "lion", elefante: "elephant", rana: "froggy", pollito: "chick", pinguino: "penguin", ballena: "whale", cactus: "cactus", girasol: "sunflower", maceta: "potted sprout", caracol: "snail", abeja: "bee", catarina: "ladybug", lluvia: "rain cloud", arcoiris: "rainbow", lunacara: "sleeping moon", estrellita: "happy star", gatomago: "wizard cat", solmistico: "the sun", lunaestrella: "moon and star", bola: "crystal ball", sombrero: "witch hat", calaverita: "little skull", copa: "chalice", reloj: "hourglass", llave: "key", vela: "candle", ojo: "mystic eye", fantasma: "little ghost", monstruo: "one-eyed monster", alien: "little alien", pulpo: "little octopus", cerdito: "piggy", vaca: "little cow", oveja: "little sheep", gallo: "rooster", pato: "duckling", cangrejo: "crab", tortuga: "little turtle", medusa: "jellyfish", tiburon: "shark", estrellamar: "starfish", concha: "seashell", trex: "T. rex", triceratops: "triceratops", brontosaurio: "long neck dinosaur", estegosaurio: "stegosaurus", dinohuevo: "hatching dino", unicornio: "unicorn", dragon: "little dragon", sirena: "mermaid tail", corona: "crown", varita: "magic wand", castillo: "castle", pocion: "potion", regalo: "gift", pastel: "cake", globo: "balloons", calabaza: "pumpkin", muneco: "snowman", arbolnavidad: "tree with a star", baston: "candy cane", nopal: "prickly pear", chile: "chili pepper", sombrerocharro: "charro hat", maracas: "maracas", ajolote: "axolotl", cempasuchil: "marigold", coche: "little car", tren: "little train", bici: "bicycle", submarino: "submarine", globoaero: "hot air balloon", faro: "lighthouse", tienda: "camping tent", helado: "ice cream", paleta: "ice pop", pizza: "pizza", hamburguesa: "burger", cafe: "hot coffee", aguacate: "avocado", cereza: "cherries", zanahoria: "carrot", paraguas: "umbrella", libro: "open book", foco: "bright idea", nota: "music note", diamante: "diamond", estrellafugaz: "shooting star", planeta: "happy planet", telescopio: "telescope", bellota: "acorn", bambu: "bamboo", rosa: "rose", monstera: "tropical leaf", ola: "wave", palmera: "palm tree", montanas: "snowy mountains", bonsai: "bonsai", triluna: "triple moon", espada: "sword", balanza: "scales", torre: "the tower", chistera: "rabbit in a hat", flechado: "heart and arrow", rueda: "wheel of fortune", rosavientos: "eight-point star", brindis: "two cups", orbitas: "the world", leonperfil: "strength", peludo: "furry one-eyed", nubemonstruo: "cloud monster", dienton: "big teeth", cornudo: "horned monster", trisojos: "three eyes", libelula: "dragonfly", escarabajo: "beetle", oruga: "caterpillar", hormiga: "ant", arana: "spider", mantis: "praying mantis", saltamontes: "grasshopper", luciernaga: "firefly", ciervolac: "stag beetle", polilla: "moth", escorpion: "scorpion", avispa: "wasp", llama: "llama", cebra: "zebra", ciervo: "deer", camello: "camel", bisonte: "bison", cocodrilo: "crocodile", lagarto: "lizard", ibis: "ibis", fresa: "strawberry", regadera: "watering can", tetera: "teapot", nubeluna: "moon on cloud" },
  chapter: (n) => `Chapter ${n}`,
  chapterTitles: { floral: "Mandala Garden", celta: "Knots and Braids", oriente: "Waves and Patterns", arabesco: "Arabesques and Stained Glass", geometrico: "Sacred Geometry", solar: "Suns and Stones", boho: "Boho Spirit" },
  muralTile: (name, col, row) => `Mural · sheet ${name} (column ${col}, row ${row})`,
  muralUp: (name) => `above: ${name}`,
  muralRight: (name) => `right: ${name}`,
  muralGuideTitle: "Build your mural",
  muralSteps: (n, wCm, hCm) => [
    `1. Color the ${n} mural sheets, in order or at random.`,
    "2. Cut out each sheet along its outer line.",
    "3. Tape them together from the back using this map: the letter is the column and the number is the row.",
    `Finished size: ${wCm} × ${hCm} cm (${(wCm / 2.54).toFixed(1)} × ${(hCm / 2.54).toFixed(1)} in).`,
  ],
  nature: {
    girasol: {
      title: "Sunflower · the golden angle",
      body: "In the classic sunflower model, each floret is turned about 137.5° from the one before: the golden angle. Because that turn never repeats exactly, the seeds pack together with almost no gaps. Look for the spirals running in both directions: this drawing has @a and @b. Real sunflowers often show consecutive Fibonacci numbers, such as @c and @d, though not always.",
    },
    estrella: {
      title: "Sea star · fivefold symmetry",
      body: "Adult echinoderms have pentaradial symmetry: five equal parts around a central axis. Their larvae, however, swim with bilateral symmetry, like ours, and reorganize during metamorphosis. The small circle off the center, the madreporite, breaks the symmetry: it connects the sea to the hydraulic system that moves the tube feet, the water vascular system.",
    },
    copo: {
      title: "Snowflake · sixfold symmetry",
      body: "Ice crystallizes in a hexagonal lattice, which is why star-shaped snowflakes have six arms. The arms grow almost alike because they experience the same changes in temperature and humidity at the same time as the flake falls: none copies the others. Since every flake passes through different clouds, finding two identical ones is very unlikely.",
    },
    diatomea: {
      title: "Diatom · living glass",
      body: "Diatoms are single-celled algae that build their walls from silica, the same compound as glass. In centric diatoms, like this one, the pores form radial rows. Ernst Haeckel drew them in “Kunstformen der Natur” (1899-1904). They are estimated to produce between a fifth and a quarter of Earth's oxygen.",
    },
  },
};

export const PAGE_TEXTS = { es: ES, en: EN };
export const PAGE_LANGS = Object.keys(PAGE_TEXTS);

/**
 * Textos del idioma pedido; español si el idioma no existe o no se indicó.
 * edits: los que cambió el usuario (pageTextEdits de bookTexts.js).
 */
export function pageTexts(lang, edits = null) {
  const T = PAGE_TEXTS[lang] || ES;
  return edits ? { ...T, ...edits, chapterTitles: { ...T.chapterTitles, ...edits.chapterTitles } } : T;
}
