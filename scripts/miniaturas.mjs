// Tiras de muestra de la biblioteca (assets/miniaturas/<paquete>.webp): cuatro figuras de cada paquete.
//   node scripts/miniaturas.mjs   (después de drawFigures.mjs; luego npm run sw:rev)
// Necesita Playwright, como drawFigures.mjs.
import fs from "node:fs";
import { createRequire } from "node:module";

/** Figuras de cada tira. */
export const SAMPLES = {
  animales: ["leon-frontal", "panda-frontal", "zorro", "buho"],
  marinas: ["tortuga-marina", "pulpo", "caballito-mar", "medusa-frontal"],
  espacio: ["planeta-anillos", "cohete-ventanas", "casco-astronauta", "sol-llamas"],
  misticas: ["loto-sagrado", "ojo-radiante", "unicornio-mistico", "triple-luna"],
  mitologia: ["dragon-alado", "ave-fenix-alas-abiertas", "hada-varita", "buho-atenea"],
  egipto: ["gato-bastet", "sobek-cocodrilo", "mascara-faraon", "camello-silla"],
  mexico: ["calavera-azucar", "ajolote-corona", "buho-alebrije", "jarron-talavera"],
  colombia: ["orquidea-flor", "perezoso-rama", "taza-cafe", "tucan-rama"],
  japon: ["gato-fortuna", "tanuki-sombrero", "zorro-kitsune", "castillo-japones"],
  dinosaurios: ["triceratops-frontal", "tiranosaurio-bebe", "estegosaurio", "braquiosaurio"],
  boho: ["atrapasuenos", "camper-flores", "mano-hamsa", "maceta-cactus"],
  cottagecore: ["cabana-paja", "raton-taza", "tetera-flores", "rana-hongo"],
  gotico: ["buho-libro", "caldero-hierbas", "gargola", "craneo-cuernos"],
  hongos: ["amanita", "trio-hongos", "rebozuelo", "parasol"],
  insectos: ["escarabajo", "polilla-luna", "caracol-adornado", "libelula"],
  paginas: ["vineta-cabana", "vineta-puerto", "vineta-montanas", "espejo-aves"],
  composiciones: ["estampillas-insectos", "corona-abeja", "estampillas-hongos", "simetria-libelula"],
  adornos: ["flor-redonda", "luna-burbujas", "sol-llamas", "ramo-campanas"],
  naturaleza: ["seta-lunares", "flor-ocho-petalos", "alas-mariposa", "helecho-fino"],
  infantiles: ["osito-corazon", "arcoiris", "globos", "caballo-balancin"],
};
const SIZE = 112;

const { chromium } = createRequire(import.meta.url)("playwright");
const browser = await chromium.launch(), page = await browser.newPage();
fs.mkdirSync("assets/miniaturas", { recursive: true });
for (const { id, file } of JSON.parse(fs.readFileSync("assets/catalogo.json", "utf8"))) {
  const pack = JSON.parse(fs.readFileSync(file, "utf8")), figs = pack.figures || pack;
  const hrefs = SAMPLES[id].map((n) => { const f = figs.find((x) => x.name === n); if (!f) throw new Error(`${id}: no existe ${n}`); return f.href; });
  const url = await page.evaluate(async ([list, size]) => {
    const c = Object.assign(document.createElement("canvas"), { width: size * list.length, height: size }), ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.imageSmoothingQuality = "high";
    for (const [i, href] of list.entries()) {
      const img = new Image(); img.src = href; await img.decode();
      const k = (size - 12) / Math.max(img.width, img.height), w = img.width * k, h = img.height * k;
      ctx.drawImage(img, i * size + (size - w) / 2, (size - h) / 2, w, h);
    }
    return c.toDataURL("image/webp", 0.8);
  }, [hrefs, SIZE]);
  fs.writeFileSync(`assets/miniaturas/${id}.webp`, Buffer.from(url.split(",")[1], "base64"));
}
await browser.close();
