// js/generators/mysteryMasks.js
// Siluetas del mandala misterioso dibujadas a partir de bocetos (hoja «Siluetas tiernas para
// colorear rejilla», aportada por la persona usuaria). Cada una es una máscara de 64×64 píxeles,
// 1 bit por píxel, en base64, fila a fila de arriba abajo; la silueta llena su lado mayor.
// Generadas por recorte y umbral de cada tarjeta. Los huecos interiores pequeños (ojos, caras, ventanas,
// manchas) se rellenan y la silueta se engruesa un píxel: a la resolución de la rejilla esos detalles
// rompían la figura en trozos. Los huecos grandes (el corazón de la ubicación) se conservan.
const N = 64;
const RAW = {
  tulipan: "AAAAB+AAAAAAAAAP8AAAAAAAAB/4AAAAAAAAP/wAAAAAB8B//gfAAAAP4P/+D+AAAB/5//8/8AAAH/3////wAAAf//////gAAB//////8AAAP//////4AAA///////gAAD//////+AAAP//////4AAB///////gAAH///////AAAf//////8AAB///////wAAH///////AAAf//////8AAB///////wAAD//////+AAAP//////4AAA///////gAAD//////+AAAH//////wAAAf//////gAAB//////8AAAH//////wAAAP/////+AAAAf/////wAAAB//////AAAAD/////8AAAAH/////gAAAAP////8AAAAAf////gAAAAA////8AAAAAB////AAAAPgD///4B/AB/4B//8A/+AP/8B/+AP/4Af/4A/gD//gD//4D+A//+AH//4P4H//wAf//w/g///AB///j+H//8AH///P4///wAP//+/n//+AA///7+///4AB////////gAH///////+AAP///////wAA///////+AAB///////4AAH///////AAAP//////4AAAf//////AAAA//////8AAAB//////gAAAD/////4AAAAH/////AAAAAP////wAAAAAH///+AAAAAAP///AAAA=",
  mariposa: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA8ADwAAAAAAH4AfgAAAH4AfgB+AHwA/8B/AP4D/wH/8D+B/A//g//8A8PgP//H//4Dw8B//+///4Hngf//////wP+D///////g/wf///////D/D///////+P8f///////9/7/////////////////////////////////////////////////////////////////////////////////////////3/////////+f/////////4//////////D/////////8H/////////gP////////8Af////////gA////////8AA////////AAA///////wAAH///////gAAf//////+AAD///////8AAP///////wAB////////gAH///////+AAf///////4AB////////gAH///////+AAf///////4AA///3////AAD//+fn//8AAP//w8P//wAAf/+Bgf/+AAA//wAA//wAAB/+AAB/+AAAB/gAAB/gAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
  pez: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAfgAAAAAAAAP/gAAAAAAAD//AAAAAAAAf/+AAAAAAAD//8AAAAAAD///wAAAAAB///+AAAAAA////4AAAAAH////wAAAAB/////gAAAAP/////gAH4B//////AB/wP/////+AP/B//////8B/8P//////4P/x///////x//H///////v/8//////////z/////////+f/////////5//////////H/////////8//////////j/////////8P/////////g//////////B/////////+H/////////8//////////z//////////n/////////+P/////////4//////////x///////z//D///////H/8H//////4P/wP/////+Af/Af/////wA/8A/////+AA/gB/////wAAAAB////8AAAAAD////wAAAAAB////gAAAAAA///+AAAAAAAAf/wAAAAAAAA/+AAAAAAAAA/wAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
  saturno: "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGAAAAAAAAAP/wAAAAAAAH//4AAAAAAB///wAAAAAAP///wAAAAAB////gAAAAAP////AAAAAB////+f/AAAP///////AAB///////+AAP///////8AA////////wAH////////AAf///////8AB////////wAP////////AA////////4AD////////AAf///////4AB////////AAH///////4AB////////AAP///////wAD///////+AAf///////gAD///////4AAf///////AAD///////+AAf///////4AD////////gAP///////8AA////////wAD///////+AAP///////wAA///////+AAB///////wAAB//9///+AAAAfgP///wAAAAAAf//+AAAAAAAf//gAAAAAAAf/4AAAAAAAAH4AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=",
  cohete: "AAAAAAAD//gAAAAAAA///AAAAAAA///+AAAAAAP///4AAAAAB////wAAAAAf////AAAAAH////8AAAAA/////wAAAAH/////AAAAA/////8AAAAP/////wAAAB//////AAAAP/////8AAAB//////wAAAP//////AAAB//////4AAAP//////gAAA//////+AAAH//////wAB////////AA////////8AP////////gB/////////AP////////4B/////////gP////////8B/////////wH////////+A/////////4D/////////gf////////8B/////////gP////////8A/////////wD////////+AP////////wAfw///////AAAB//////4AAAP//////AAAA//////4AAAH//////AAAAf/////4AAAB//////AAAAD/////8AAAAX/////wAAAH//////AAAA//////8AAAH8/////wAAA/x/////AAAH+D////8AAAfwH////wAAB/AP///+AAAP8Bv7//4AAA/wPfH//gAAH/H8Af/+AAAf//wB//wAAB///AH//AAAH//8Af/4AAAf//gB//AAAB//8AH/4AAAH//gAf/AAAAf/4AB/4AAAB//AAH/AAAAD/gAAfwAAAA=",
  torre_eiffel: "AAAAA8AAAAAAAAADwAAAAAAAAAPAAAAAAAAAA8AAAAAAAAAHwAAAAAAAAAfgAAAAAAAAH/AAAAAAAAA/+AAAAAAAAH/8AAAAAAAAf/wAAAAAAAB//AAAAAAAAH/8AAAAAAAAf/wAAAAAAAA/+AAAAAAAAB/4AAAAAAAAP/gAAAAAAAA/+AAAAAAAAD/4AAAAAAAAP/gAAAAAAAB//AAAAAAAAH/8AAAAAAAAf/wAAAAAAAB//AAAAAAAAH/+AAAAAAAAf/4AAAAAAAB//gAAAAAAAf//gAAAAAAD///AAAAAAAf//8AAAAAAB///wAAAAAAH///AAAAAAAP//8AAAAAAA///gAAAAAAD//+AAAAAAAP//8AAAAAAB///wAAAAAAH///AAAAAAA///+AAAAAAD///4AAAAAAP///wAAAAAB////AAAAAAH///8AAAAAB////+AAAAAf////8AAAAD/////4AAAAP/////wAAAA//////AAAAD/////8AAAAP/////gAAAAf////+AAAAD/////4AAAAP/////wAAAB//////AAAAH/////+AAAA//////8AAAH//+///wAAA///AP//gAAD//gAP/+AAAf/8AAf/8AAB//gAA//4AAP/+AAD//wAB//4AAH//gAP//AAAf/+AA//8AAB//4A=",
  ubicacion: "AAAD///AAAAAAAf//+AAAAAAP////AAAAAB////+AAAAAP////8AAAAB/////4AAAAP/////4AAAB//////wAAAP//////gAAB//////+AAAP//////8AAB///////4AAP///////wAA////////AAH///////+AAf/+H/h//4AB//AH4A//wAP/4APAB//AA//gAYAH/8AD/8AAAAP/wAf/wAAAA//gB//AAAAD/+AH/8AAAAP/4Af/wAAAA//gD//AAAAD//AH/8AAAAP/4A//4AAAA//wB//gAAAH/+AH//AAAAf/4Af/8AAAD//gB//4AAAf/+AD//wAAD//wAP//gAAf//AAf//AAD//8AB//+AAf//gAH//8AD//+AAf//4Af//wAA///wD///AAB///w///4AAH///v///gAAP//////8AAA///////wAAB//////+AAAD//////4AAAP//////AAAAf/////4AAAA//////AAAAB/////4AAAAD/////gAAAAP////8AAAAAf////gAAAAA////8AAAAAB////gAAAAAH///+AAAAAAP///wAAAAAAf//+AAAAAAA///wAAAAAAB//+AAAAAAAD//wAAAAAAAH/+AAAAAAAAP/wAAAAAAAAf+AAAAAAAAA/wAAAAAAAAB+AAAAA=",
  gota: "AAAAA8AAAAAAAAAH4AAAAAAAAAfgAAAAAAAAD/AAAAAAAAAf+AAAAAAAAB/4AAAAAAAAP/wAAAAAAAB//gAAAAAAAH/+AAAAAAAA//8AAAAAAAH//4AAAAAAA///wAAAAAAH///AAAAAAA///+AAAAAAD///8AAAAAAf///4AAAAAD////wAAAAAf////gAAAAD/////AAAAAf////+AAAAD/////8AAAAf/////4AAAB//////gAAAP//////AAAB//////+AAAH//////4AAA///////wAAH///////gAAf//////+AAD///////8AAP///////wAB////////gAH///////+AAf///////4AB////////gAP////////AA////////8AD////////wAP////////AA////////8AD////////wAP////////AA////////8AD////////wAP////////AA////////8AB////////gAH///////+AAf///////4AA////////gAD///////8AAP///////wAAf//////+AAA///////4AAD///////AAAH//////4AAAP//////AAAAf/////4AAAA//////AAAAB/////4AAAAD/////AAAAAD////wAAAAAH///+AAAAAAH///gAAA=",
};

const decode = (b64) => {
  const bin = globalThis.atob(b64), bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
};
const cache = new Map();

/** Predicado (x, y) → dentro de la silueta, con x a la derecha e y hacia arriba en [-1, 1]². */
export function maskTest(name) {
  if (!cache.has(name)) cache.set(name, decode(RAW[name]));
  const bits = cache.get(name);
  return (x, y) => {
    const px = Math.floor(((x + 1) / 2) * N), py = Math.floor(((1 - y) / 2) * N);
    if (px < 0 || py < 0 || px >= N || py >= N) return false;
    const i = py * N + px;
    return (bits[i >> 3] >> (7 - (i & 7))) & 1;
  };
}

export const MASK_NAMES = Object.keys(RAW);
