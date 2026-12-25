// js/core/figureNames.js
// Nombre legible de una ilustración: «pez-leon» → «Pez león». Los paquetes guardan los nombres sin
// acentos porque también son identificadores; las imágenes del usuario se muestran como las subió.
const ACCENTS = Object.fromEntries("búho tejón tucán lémur ártico camaleón león camarón tiburón delfín ermitaño órbita órbitas cósmica fósil místico mística mágico mágica mágicas astronómico astronómica cáliz piña pirámide pentáculo nórdicas poción corazón esférico árbol dólar timón cráteres cráter estación océano manticora:mantícora pájaro céltica águila fénix mitológico clásica ánfora dragón murciélago volcán cría pétalos montañas árboles cumpleaños arcoíris moño piñata bebé avión prehistórico pterodáctilo libélula júpiter caparazón hélice círculos balancín guía pequeña trío trébol cráneo satélite compás ángel leviatán medallón escorpión hermitano:ermitaño saturno:Saturno james:James webb:Webb horus:Horus atenea:de_Atenea olimpo:del_Olimpo fenrir:Fenrir jurásico".split(" ").map((w) => {
  const [plain, shown] = w.includes(":") ? w.split(":") : [w, w];
  return [plain.normalize("NFD").replace(/[\u0300-\u036f]/g, ""), shown.replaceAll("_", " ")];
}));
// Palabras que piden «de» delante: hoja-roble → «Hoja de roble»
const OF = new Set("papel juguete roble hiedra arce libelula abetos brotes olivo bayas laurel flores pino hierba trigo moras trebol mar arena barco ballena helice lunares rayas rombos remolino cumpleanos mascota huevo garra cristal cristales planta gas meteoros asteroides llamas regalo playa flor vientos rocas perfil percebes guijarros impacto meteorito saturno comunicaciones tres cinco ocho un uno repisa desierto rayos hojas triceratops abundancia hojas luces".split(" "));
const JOINERS = new Set(["de", "del", "la", "y", "entre", "con", "tres"]);

// Las que la regla no resuelve
const WHOLE = { "dragon-alado": "Dragón alado", "ciclope-tierno": "Cíclope tierno", "fauno-flauta": "Fauno con flauta", "hada-varita": "Hada con varita", "reina-nefertiti": "Reina Nefertiti", "ibis-thot": "Ibis de Thot", "anubis-recostado": "Anubis recostado", "buey-apis": "Buey Apis", "sarcofago-faraon": "Sarcófago del faraón", "vaso-canopo": "Vaso canopo", "cayado-latigo": "Cayado y látigo", "columna-loto": "Columna de loto", "abanico-plumas": "Abanico de plumas", "palmeras-oasis": "Palmeras del oasis", "anubis-guardian": "Anubis guardián", "gato-bastet": "Gata Bastet", "halcon-horus": "Halcón Horus", "mascara-faraon": "Máscara del faraón", "piramides-sol": "Pirámides y sol", "diente-leon-flor": "Diente de león", "cria-huevo": "Cría en el huevo", "nido-huevo": "Nido con huevo", "helechos-huevo": "Huevo entre helechos", "mariposa-alas-lunares": "Mariposa de alas lunares", "aguila-trueno-rayos": "Águila del trueno", "estrella-flor": "Estrella en flor", "cactus-flor": "Cactus en flor", "nebulosa-flor": "Nebulosa en flor", "cactus-rocas": "Cactus entre rocas", "dado-tres": "Dado con tres puntos", "dado-uno": "Dado con un punto", "caliz-flores-luna": "Cáliz con flores y luna", "rosa-vientos": "Rosa de los vientos", "sol-rayos": "Sol con rayos", "caramelo-remolino": "Caramelo en remolino" };

export function figureLabel(name = "") {
  const base = String(name).replace(/\.(png|jpe?g|webp|svg|gif)$/i, "");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(base)) return base;
  if (WHOLE[base]) return WHOLE[base];
  const text = base.split("-").map((w, i, all) => (i && OF.has(w) && !JOINERS.has(all[i - 1]) ? "de " : "") + (ACCENTS[w] || w)).join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}
