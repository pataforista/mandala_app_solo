import { getStateFromURL, setStateToURL, randomSeed32 } from "./core/urlState.js";
import { createDoc, presets as PAGE_PRESETS } from "./core/svgDoc.js";
import { renderDocToSvgString } from "./core/svgRender.js";
import { downloadTextFile, downloadPng, downloadPdf, downloadBatchPdf, downloadBookPdf, bookPageCount, flattenSvgElement, svgStringToImageData } from "./core/export.js";
import { mulberry32, pick, rFloat } from "./core/prng.js";
import { generateMandalaLayers } from "./generators/mandalaLayers.js";
import { generateMandalaRadial } from "./generators/mandalaRadial.js";
import { generateMandalaClassic } from "./generators/mandalaClassic.js";
import { BOOK_STYLES as THUMB_STYLES } from "./core/bookPlan.js";
import { StateHistory } from "./core/history.js";
import { saveToFavorites, getFavorites, deleteFavorite } from "./core/storage.js";
import { ImageProcessor } from "./core/imageProcessor.js";
import { PathBuilder } from "./core/pathBuilder.js";
import { parseMuralSize, planBook, bestSellerProfile, pageStrokeMm, addSpecialPages, specialPageCount, muralTilePositions, GROWTH_STAGES, BOOK_STYLES, BESTSELLER_STYLE_W, chapterLayout, insertChapterDividers, applyPageOverride, PRODUCT_PROFILES, BOOK_THEMES, assignFigureUses, stylesForSize, packTheme, DECOR_PACKS } from "./core/bookPlan.js";
import { curateBook, attemptChoice, twinTargets as curatorTwinTargets, WEAK_SCORE, CURATE_TRIES } from "./core/bookCurator.js";
import { withSpecialPages, specialLabel } from "./generators/specialPages.js";
import { mysteryPool } from "./core/mysteryThemes.js";
import { MYSTERY_SHAPES, MYSTERY_KEYS } from "./generators/mysteryMandala.js";
import { pageTexts } from "./core/pageTexts.js";
import { countTextEdits, pageTextEdits, resolveTexts, sanitizeTexts } from "./core/bookTexts.js";
import { drawTextPage } from "./core/textPages.js";
import { setupBookTextsDialog } from "./ui/bookTextsDialog.js";
import { escapeXml } from "./core/svgText.js";
import { blankRun, kdpMaxPages, kdpTitleIssues, kdpSafeMarginMm, kdpChecklist, bookLayout, kdpCoverDimensions } from "./core/kdp.js";
import { figureLabel } from "./core/figureNames.js";
import { loadImageFile, figureFromImage, withStamp, withThinInk, hasThin } from "./core/figureImport.js";
import { fitOf } from "./generators/pageComposer.js";
import { motifDealer, motifVocabulary } from "./generators/motifs.js";
import { isAiImage, packFigures, unpackFigures, encodeCls, decodeCls } from "./core/figurePack.js";
import { autoSaveProject, loadAutoSave, saveNamedProject, listProjects, loadProject, deleteProject, duplicateProject, serializeProject, deserializeProject, stylesChangedSince } from "./core/projects.js";
import { emptyEdits, applyEdits, removePages, removedUnits, restorePages, addPages, movePages, stepPage, editCounts, packEdits, unpackEdits } from "./core/bookEdits.js";
import { STYLE_GRAMMAR_VERSION } from "./generators/styles/index.js";
import { checkFigure, checklistHtml, REQUIREMENTS_HTML, CHECKLIST_CSS } from "./core/figureChecks.js";
import { measureSvg, commercialScore } from "./core/commercialMetrics.js";
import { pageFingerprint, similarPairs } from "./core/variety.js";
import { COLORING_PRESETS, levelToGeneratorOpts } from "./core/levels.js";

// Helper de notificaciones no intrusivas usando Shoelace Toast
export function showToast(message, variant = "primary", icon = "info-circle", duration = 3000) {
  try {
    // El mensaje va como texto, nunca como HTML: puede llevar el nombre de un proyecto o de un
    // paquete leído de un archivo .json ajeno.
    const alertEl = Object.assign(document.createElement("sl-alert"), { variant, closable: true, duration });
    const iconEl = Object.assign(document.createElement("sl-icon"), { name: icon, slot: "icon" });
    alertEl.append(iconEl, " " + String(message));
    document.body.appendChild(alertEl);
    // toast() mueve el aviso a su pila y lo retira al cerrarse; retirarlo también aquí
    // hacía fallar a Shoelace (removeChild) y dejaba su pila vacía en la página.
    if (typeof alertEl.toast === "function") {
      return alertEl.toast();
    }
    alertEl.addEventListener("sl-after-hide", () => alertEl.remove());
  } catch (err) {
    console.warn("Toast notification fallback:", err);
  }
}

// Copia texto al portapapeles. La API moderna sólo existe en contextos seguros (https o
// localhost); en http de red local o navegadores viejos se usa el método clásico con un textarea.
export async function copyText(text) {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
  const ta = Object.assign(document.createElement("textarea"), { value: text, readOnly: true });
  ta.style.cssText = "position:fixed;top:0;left:0;opacity:0;";
  document.body.appendChild(ta);
  ta.select();
  const ok = document.execCommand?.("copy");
  ta.remove();
  if (!ok) throw new Error("copia no disponible");
}

// Confirmación con el diálogo de Shoelace (sustituye a window.confirm). Resuelve true sólo
// si se pulsa «Aceptar»; cerrar con Esc, la X o fuera del diálogo cuenta como cancelar.
export function showConfirm(message, { title = "Confirmar acción", confirmLabel = "Aceptar", cancelLabel = "Cancelar", variant = "primary" } = {}) {
  const dialog = document.getElementById("confirmDialog");
  const msgEl = document.getElementById("confirmDialogMessage");
  const okBtn = document.getElementById("confirmDialogOk");
  const cancelBtn = document.getElementById("confirmDialogCancel");
  if (!dialog || !okBtn || !cancelBtn || typeof dialog.show !== "function") {
    console.warn("Diálogo de confirmación no disponible:", message);
    return Promise.resolve(false);
  }
  return new Promise((resolve) => {
    let answer = false;
    dialog.label = title;
    if (msgEl) msgEl.textContent = message;
    okBtn.textContent = confirmLabel;
    okBtn.variant = variant;
    cancelBtn.textContent = cancelLabel;
    const onOk = () => { answer = true; dialog.hide(); };
    const onCancel = () => { answer = false; dialog.hide(); };
    const onHide = (e) => {
      if (e.target !== dialog) return; // sl-hide de un hijo (p. ej. un tooltip) no cierra
      okBtn.removeEventListener("click", onOk);
      cancelBtn.removeEventListener("click", onCancel);
      dialog.removeEventListener("sl-after-hide", onHide);
      resolve(answer);
    };
    okBtn.addEventListener("click", onOk);
    cancelBtn.addEventListener("click", onCancel);
    dialog.addEventListener("sl-after-hide", onHide);
    dialog.show();
  });
}

// «Sorpréndeme»: diseños que prueba como mucho y puntuación con la que se conforma
const SHUFFLE_TRIES = 5;
const SHUFFLE_GOOD = 80;

const historyMan = new StateHistory();
const imgProc = new ImageProcessor();
let currentImage = null;
let currentImagePoints = [];
// Imágenes del usuario ya procesadas: [{ name, img (original o null si vino de un paquete),
// fig: { href, cls, w, h } }]. La activa es la que se ve en la vista previa.
let userFigures = [];
let activeFigure = 0;
let currentProjectId = null;
let currentProjectName = "Sin guardar";
let listenersBound = false;
// Vista previa del libro: la define bindUI. Con la pestaña «Libro KDP» abierta, la hoja
// enseña las páginas del libro en vez del diseño suelto: { active(), schedule(), show(tipo) }
let bookPreview = null;
let enterTab = null; // la define bindUI
const showTab = (name) => enterTab?.(name);

const stage = document.getElementById("stage");
  // Controles de zoom interactivo para inspección de trazos
  let stageZoom = 1.0;
  const zoomLevelText = document.getElementById("zoomLevelText");
  const btnZoomIn = document.getElementById("btnZoomIn");
  const btnZoomOut = document.getElementById("btnZoomOut");
  const btnZoomReset = document.getElementById("btnZoomReset");
  // Con zoom, la hoja se arrastra: antes las esquinas ampliadas quedaban fuera del alcance
  const stageBox = document.getElementById("stage-container");
  let panX = 0, panY = 0, panFrom = null;
  const placeStage = () => {
    if (stage) stage.style.transform = stageZoom === 1.0 ? "none" : `${panX || panY ? `translate(${panX}px, ${panY}px) ` : ""}scale(${stageZoom})`;
  };
  const clampPan = () => {
    // Nunca más allá del borde de la hoja: medio ancho ampliado
    const mx = (stage?.offsetWidth || 0) * stageZoom / 2, my = (stage?.offsetHeight || 0) * stageZoom / 2;
    panX = Math.max(-mx, Math.min(mx, panX));
    panY = Math.max(-my, Math.min(my, panY));
  };
  stage?.addEventListener("pointerdown", (e) => {
    if (stageZoom <= 1 || e.button) return;
    panFrom = { x: e.clientX - panX, y: e.clientY - panY };
    stage.setPointerCapture?.(e.pointerId);
    stageBox?.classList.add("panning");
  });
  stage?.addEventListener("pointermove", (e) => {
    if (!panFrom) return;
    panX = e.clientX - panFrom.x;
    panY = e.clientY - panFrom.y;
    clampPan();
    placeStage();
  });
  const endPan = () => { panFrom = null; stageBox?.classList.remove("panning"); };
  ["pointerup", "pointercancel"].forEach(t => stage?.addEventListener(t, endPan));
  const applyStageZoom = (val) => {
    stageZoom = Math.min(3.0, Math.max(0.5, Math.round(val * 100) / 100));
    if (stageZoom <= 1) { panX = 0; panY = 0; }
    clampPan();
    placeStage();
    stageBox?.classList.toggle("zoomed", stageZoom > 1);
    if (zoomLevelText) zoomLevelText.textContent = `${Math.round(stageZoom * 100)}%`;
  };
  btnZoomIn?.addEventListener("click", () => applyStageZoom(stageZoom + 0.25));
  btnZoomOut?.addEventListener("click", () => applyStageZoom(stageZoom - 0.25));
  btnZoomReset?.addEventListener("click", () => applyStageZoom(1.0));
const presetEl = document.getElementById("preset");
const petalsEl = document.getElementById("petals");

const complexityEl = document.getElementById("complexity");
const organicEl = document.getElementById("organic");

const seedInputEl = document.getElementById("seed");
const structurePresetEl = document.getElementById("structurePreset");

const strokeWidthEl = document.getElementById("strokeWidth");
const framesEl = document.getElementById("frames");
const pageBorderEl = document.getElementById("pageBorder");

// Phase 5: Coloring Book Controls
// Deslizadores de «Trazo y detalle» que se llaman igual que su ajuste
const DETAIL_SLIDERS = ["spacing", "densityFactor", "minCellArea", "detailSimplification"];

// New coloring book features
const coloringPresetEl = document.getElementById("coloringPreset");
const outlineModeEl = document.getElementById("outlineMode");

const styleModeEl = document.getElementById("styleMode");
// Marca la miniatura del estilo activo en «Diseñar»
const syncStyleModeThumbs = () => document.querySelectorAll("[data-style-mode]").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.styleMode === state.styleMode)));
const layer1IntensityEl = document.getElementById("layer1Intensity");
const layer2IntensityEl = document.getElementById("layer2Intensity");
const layer3IntensityEl = document.getElementById("layer3Intensity");
const layer4IntensityEl = document.getElementById("layer4Intensity");
const layer5IntensityEl = document.getElementById("layer5Intensity");
const layer6IntensityEl = document.getElementById("layer6Intensity");
const layer7IntensityEl = document.getElementById("layer7Intensity");
const layer8IntensityEl = document.getElementById("layer8Intensity");

const generatorTypeEl = document.getElementById("generatorType");
const spiroEnabledEl = document.getElementById("spiroEnabled");
const layersAccordionItem = document.getElementById("layersAccordionItem");
const imageAccordionItem = document.getElementById("imageAccordionItem");
const imageSpinner = document.getElementById("imageSpinner");

const progressDialog = document.getElementById("progressDialog");
let activeExportAbortController = null;
const btnCancelProgress = document.getElementById("btnCancelProgress");
if (btnCancelProgress) {
  btnCancelProgress.addEventListener("click", () => {
    if (activeExportAbortController) {
      activeExportAbortController.abort();
      const ps = document.getElementById("progressStatus");
      if (ps) ps.textContent = "Cancelando...";
      btnCancelProgress.disabled = true;
    }
  });
}
// Mientras se exporta, Esc o un clic fuera no cierran el aviso: la exportación seguía sin que se
// viera ni se pudiera cancelar. Para pararla está «Cancelar».
progressDialog?.addEventListener("sl-request-close", (e) => { if (activeExportAbortController) e.preventDefault(); });
const progressStatus = document.getElementById("progressStatus");
const progressBar = document.getElementById("progressBar");

const previewQualityEl = document.getElementById("previewQuality");
const layoutModeEl = document.getElementById("layoutMode");
const pngDpiEl = document.getElementById("pngDpi");
const layerPresetEl = document.getElementById("layerPreset");

const regenBtn = document.getElementById("regen");
const downloadBtn = document.getElementById("download");
const downloadPngBtn = document.getElementById("downloadPng");
const downloadPdfBtn = document.getElementById("downloadPdf");
const shareBtn = document.getElementById("share");

const undoBtn = document.getElementById("undo");
const redoBtn = document.getElementById("redo");
const saveFavBtn = document.getElementById("saveFav");
const openGalleryBtn = document.getElementById("openGallery");
const galleryDrawer = document.getElementById("galleryDrawer");
const galleryContainer = document.getElementById("galleryContainer");
const recentContainer = document.getElementById("recentContainer");
const closeGalleryBtn = document.getElementById("closeGallery");

const pathsText = document.getElementById("pathsText");
const commercialScoreEl = document.getElementById("commercialScore");

const kaleidoscopeEl = document.getElementById("kaleidoscope");
const texturesEl = document.getElementById("textures");

const imageThresholdEl = document.getElementById("imageThreshold");
const imageZoomEl = document.getElementById("imageZoom");
const imageScaleEl = document.getElementById("imageScale");
const imageOffsetXEl = document.getElementById("imageOffsetX");
const imageOffsetYEl = document.getElementById("imageOffsetY");
const imageIntensityEl = document.getElementById("imageIntensity");
const imageMirrorEl = document.getElementById("imageMirror");
const showGuidesEl = document.getElementById("showGuides");
const imageUploadEl = document.getElementById("imageUpload");
const compositionEl = document.getElementById("composition");
const frameStyleEl = document.getElementById("frameStyle");
const centerArtScaleEl = document.getElementById("centerArtScale");
const centerArtAccordionItem = document.getElementById("centerArtAccordionItem");
const uploadBtn = document.getElementById("uploadBtn");

// Motor "classic": gramática de libro comercial (bandas llenas, pétalos en capas)
const DEFAULTS = {
  generatorType: "classic",
  spiroEnabled: false,
  preset: "KDP_8_5x11",
  petals: 12,
  complexity: 130,
  organic: 0.25,
  strokeWidth: 0.55,
  frames: true,
  pageBorder: true,
  kaleidoscope: true,
  textures: true,
  styleMode: "sashiko",
  layer1Intensity: 0.85,
  layer2Intensity: 0.75,
  layer3Intensity: 0.8,
  layer4Intensity: 0.7,
  layer5Intensity: 0.55,
  layer6Intensity: 0.8,
  layer7Intensity: 0.65,
  layer8Intensity: 0.35,
  seed: randomSeed32() >>> 0,
  structurePreset: "custom",
  imageThreshold: 128,
  imageZoom: 1.0,
  imageScale: 1.0,
  imageOffsetX: 0,
  imageOffsetY: 0,
  imageIntensity: 1.0,
  imageMirror: true,
  showGuides: false,
  previewQuality: "high",
  layoutMode: "single",
  pngDpi: 300,
  layerPreset: "custom",
  // Phase 5: Coloring Book Controls
  spacing: 0.3,
  densityFactor: 0.7,
  minCellArea: 3.0,
  detailSimplification: 0.5,
  // New coloring book features
  outlineMode: false,
  coloringPreset: "adulto",
  // Composición de página y medallón (motor clásico)
  composition: "centro",
  frameStyle: "redondeado",
  centerArt: "ninguno",
  centerArtScale: 0.42,
  figureDensity: 0.3,
  figureFillInside: true,
  figureFillOutside: true,
};

const STRUCTURE_PRESETS = {
  custom: null,
  simple: {
    petals: 10, complexity: 65, organic: 0.15, strokeWidth: 0.9,
    styleMode: "sashiko", layer1Intensity: 0.65, layer2Intensity: 0.55, layer3Intensity: 0.4,
    layer4Intensity: 0.5, layer5Intensity: 0.25, layer6Intensity: 0.55, layer7Intensity: 0.3, layer8Intensity: 0.08,
    frames: true, pageBorder: true,
  },
  balanced: {
    petals: 14, complexity: 130, organic: 0.25, strokeWidth: 0.55,
    styleMode: "sashiko", layer1Intensity: 0.85, layer2Intensity: 0.75, layer3Intensity: 0.8,
    layer4Intensity: 0.7, layer5Intensity: 0.55, layer6Intensity: 0.8, layer7Intensity: 0.65, layer8Intensity: 0.3,
    frames: true, pageBorder: true,
  },
  detailed: {
    petals: 24, complexity: 240, organic: 0.3, strokeWidth: 0.4,
    styleMode: "sashiko", layer1Intensity: 0.95, layer2Intensity: 0.95, layer3Intensity: 0.95,
    layer4Intensity: 0.9, layer5Intensity: 0.85, layer6Intensity: 0.95, layer7Intensity: 0.85, layer8Intensity: 0.65,
    frames: true, pageBorder: true,
  },
  botanical: {
    petals: 14, complexity: 150, organic: 0.8, strokeWidth: 0.55,
    styleMode: "floral", layer1Intensity: 0.8, layer2Intensity: 0.8, layer3Intensity: 0.9,
    layer4Intensity: 0.6, layer5Intensity: 0.5, layer6Intensity: 0.75, layer7Intensity: 0.95, layer8Intensity: 0.35,
    frames: true, pageBorder: true,
  },
  geometric: {
    petals: 18, complexity: 175, organic: 0.05, strokeWidth: 0.5,
    styleMode: "geometric", layer1Intensity: 0.9, layer2Intensity: 0.85, layer3Intensity: 0.8,
    layer4Intensity: 0.9, layer5Intensity: 0.65, layer6Intensity: 0.85, layer7Intensity: 0.0, layer8Intensity: 0.25,
    frames: true, pageBorder: true,
  },
  islamico: {
    petals: 8, complexity: 160, organic: 0.0, strokeWidth: 0.5,
    styleMode: "islamico", layer1Intensity: 0.9, layer2Intensity: 0.9, layer3Intensity: 0.95,
    layer4Intensity: 0.85, layer5Intensity: 0.6, layer6Intensity: 0.9, layer7Intensity: 0.75, layer8Intensity: 0.5,
    frames: true, pageBorder: true,
  },
  azteca: {
    petals: 20, complexity: 180, organic: 0.05, strokeWidth: 0.55,
    styleMode: "azteca", layer1Intensity: 0.95, layer2Intensity: 0.8, layer3Intensity: 0.9,
    layer4Intensity: 0.9, layer5Intensity: 0.75, layer6Intensity: 0.9, layer7Intensity: 0.8, layer8Intensity: 0.55,
    frames: true, pageBorder: true,
  },
  yantra: {
    petals: 10, complexity: 140, organic: 0.1, strokeWidth: 0.55,
    styleMode: "yantra", layer1Intensity: 0.95, layer2Intensity: 0.9, layer3Intensity: 0.9,
    layer4Intensity: 0.85, layer5Intensity: 0.55, layer6Intensity: 0.8, layer7Intensity: 0.85, layer8Intensity: 0.4,
    frames: true, pageBorder: true,
  },
  boho: {
    petals: 12, complexity: 140, organic: 0.35, strokeWidth: 0.55,
    styleMode: "boho", layer1Intensity: 0.85, layer2Intensity: 0.85, layer3Intensity: 0.9,
    layer4Intensity: 0.85, layer5Intensity: 0.55, layer6Intensity: 0.8, layer7Intensity: 0.75, layer8Intensity: 0.4,
    frames: true, pageBorder: true,
  },
  celtico: {
    petals: 12, complexity: 135, organic: 0.55, strokeWidth: 0.55,
    styleMode: "celtico", layer1Intensity: 0.8, layer2Intensity: 0.85, layer3Intensity: 0.9,
    layer4Intensity: 0.85, layer5Intensity: 0.55, layer6Intensity: 0.8, layer7Intensity: 0.75, layer8Intensity: 0.4,
    frames: true, pageBorder: true,
  },
};

// COLORING_PRESETS se importa desde ./core/levels.js (fuente única de verdad)

const recentSeeds = [];

// Pétalos que se dibujan: siempre pares, en la vista previa, las descargas y el libro
const evenPetals = (n) => Math.max(6, Math.round(n / 2) * 2);

// El selector «Nivel de dificultad» arranca en «Adulto»: los valores iniciales deben ser
// los de ese nivel. Antes se partía de trazo 0,55 mm y celda mínima 3 mm², y el nivel
// sólo se aplicaba al cambiarlo, así que un libro nuevo salía con línea fina sin avisar.
Object.assign(DEFAULTS, COLORING_PRESETS[DEFAULTS.coloringPreset]);
const state = getStateFromURL(DEFAULTS);

// Un enlace, un favorito o un proyecto (de otra versión, o editado a mano) puede traer valores
// que los controles no admiten: 99999 pétalos, un papel que no existe… Se ajustan a lo que la
// app sabe dibujar para que la pantalla y el dibujo digan siempre lo mismo.
const STATE_RANGES = {
  petals: [6, 96], complexity: [20, 320], organic: [0, 1], strokeWidth: [0.1, 5], spacing: [0, 1], densityFactor: [0.2, 1.5],
  minCellArea: [1, 8], detailSimplification: [0, 1], centerArtScale: [0.3, 0.55], figureDensity: [0, 1],
  imageThreshold: [10, 240], imageZoom: [0.1, 3], imageScale: [0.5, 2.5], imageOffsetX: [-100, 100], imageOffsetY: [-100, 100], imageIntensity: [0, 1],
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map(n => [`layer${n}Intensity`, [0, 1]])),
};
const COMPOSITIONS = ["centro", "fondo", "constelacion", "esquinas", "gigante", "medio"];
const FRAME_STYLES = ["redondeado", "doble", "feston", "ninguno", "cordon", "ondas", "gotas", "esquinas", "recinto"];
const STATE_CHOICES = {
  preset: Object.keys(PAGE_PRESETS), styleMode: BOOK_STYLES, composition: COMPOSITIONS, frameStyle: FRAME_STYLES,
  generatorType: ["classic", "layers", "radial"], previewQuality: ["low", "medium", "high"], layoutMode: ["single", "grid2x2", "grid3x3"],
  pngDpi: [150, 300, 600], layerPreset: ["custom", "equilibrado", "centro", "borde", "alterno"],
  // Las plantillas sin opción en el selector (azteca, yantra, céltico, boho) lo dejarían en blanco
  structurePreset: ["custom", "simple", "balanced", "detailed", "botanical", "geometric", "islamico"],
  coloringPreset: Object.keys(COLORING_PRESETS), centerArt: ["ninguno", "figura", "medallon"],
};
function sanitizeState(s) {
  if (s.styleMode === "hashiko") s.styleMode = "sashiko";
  s.pngDpi = Number(s.pngDpi);
  for (const [k, [min, max]] of Object.entries(STATE_RANGES)) {
    const n = Number(s[k]);
    s[k] = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : DEFAULTS[k];
  }
  s.petals = evenPetals(s.petals);
  for (const [k, list] of Object.entries(STATE_CHOICES)) if (!list.includes(s[k])) s[k] = DEFAULTS[k];
  for (const [k, d] of Object.entries(DEFAULTS)) if (typeof d === "boolean") s[k] = s[k] === true || s[k] === "true";
  s.seed = Number(s.seed) >>> 0;
  return s;
}
sanitizeState(state);

if (!stage || !presetEl || !petalsEl || !complexityEl || !organicEl || !seedInputEl || !structurePresetEl) {
  throw new Error("Faltan elementos esenciales de la UI. Verifica que el HTML esté completo.");
}

function clampInt(v, a, b) {
  return Math.max(a, Math.min(b, v | 0));
}

function clampFloat(v, a, b) {
  return Math.max(a, Math.min(b, parseFloat(v) || 0));
}


function applyStructurePreset(presetKey) {
  const preset = STRUCTURE_PRESETS[presetKey];
  if (!preset) return false;

  Object.entries(preset).forEach(([key, value]) => {
    state[key] = value;
  });

  state.structurePreset = presetKey;
  return true;
}

// "Densidad de Patrones" escala la complejidad; 0.7 (valor por defecto) = sin cambio
function densityScale(s) {
  const d = Number.isFinite(s.densityFactor) ? s.densityFactor : 0.7;
  return Math.min(1.6, Math.max(0.3, d / 0.7));
}

function buildOpts(s) {
  return {
    seed: s.seed,
    petals: s.petals,
    complexity: Math.max(20, Math.round(s.complexity * densityScale(s))),
    strokeWidthMm: s.strokeWidth,
    organicLevel: s.organic,
    includeFrames: s.frames,
    pageBorder: s.pageBorder,
    kaleidoscope: s.kaleidoscope,
    textures: s.textures && !s.outlineMode, // Disable textures in outline mode
    styleMode: s.styleMode,
    layer1Intensity: s.layer1Intensity,
    layer2Intensity: s.layer2Intensity,
    layer3Intensity: s.layer3Intensity,
    layer4Intensity: s.layer4Intensity,
    layer5Intensity: s.layer5Intensity,
    layer6Intensity: s.layer6Intensity,
    layer7Intensity: s.layer7Intensity,
    layer8Intensity: s.layer8Intensity,
    imageMirror: s.imageMirror,
    // Phase 5: Coloring Book Controls
    spacing: s.spacing,
    densityFactor: s.densityFactor,
    minCellAreaMm2: s.minCellArea,
    detailSimplification: s.detailSimplification,
    outlineMode: s.outlineMode,
    composition: s.composition,
    frameStyle: s.frameStyle,
    ...resolveUserImage(s),
  };
}

const FIGURE_USES = [
  ["ninguno", "No usar"],
  ["figura", "Figura rellena de mandalas"],
  ["anillos", "Anillos alrededor de un mandala"],
  ["medallon", "Medallón central"],
  ["extra", "Ilustración extra (decorado de fondo)"],
];

// Imagen del usuario según el uso que ELIGIÓ para ella (nada es automático):
// figura rellena, anillos de copias alrededor de un mandala o medallón central.
// La vista previa usa la imagen seleccionada (borde morado) con su uso.
function resolveUserImage(s, entry = userFigures[activeFigure]) {
  // Ilustraciones extra (huevos, huellas, palmeras…): no son la figura de la página sino decorado; van en el
  // relleno de TODAS las páginas, tenga o no la página una figura elegida.
  // Se usa el dibujo original y no el «sello»: el engrosado del sello cierra los huecos de
  // hojas, ventanas y nidos y los deja como manchas negras macizas en el PDF.
  const extraArt = userFigures.filter(m => m.use === "extra" && m.fig).map(m => ({ href: m.fig.href, w: m.fig.w, h: m.fig.h }));
  const out = { figure: null, centerArt: null, figureRing: null, extraArt: extraArt.length ? extraArt : null,
    figureDensity: s.figureDensity, figureFillInside: s.figureFillInside, figureFillOutside: s.figureFillOutside };
  const fig = entry?.fig;
  if (!fig || !entry.use || entry.use === "ninguno" || entry.use === "extra") return out;
  const stamp = fig.stampHref || fig.href;
  // Con «Afinar el trazo», la figura rellena usa su versión de línea fina
  if (entry.use === "figura") out.figure = thinOn() && hasThin(fig) ? { ...fig, href: fig.thinHref || fig.href } : fig;
  // Una página terminada sale tal cual: sin mandalas dentro, sin adornos alrededor y sin marco
  if (entry.use === "figura" && fig.fullPage) Object.assign(out, { figureFillInside: false, figureFillOutside: false, frameStyle: "ninguno" });
  else if (entry.use === "anillos") out.figureRing = { href: stamp, centerHref: stamp, w: fig.w, h: fig.h, cls: fig.cls, theme: fig.theme };
  // El medallón mide el doble que las copias del anillo: si el dibujo ya es de trazo grueso (tiene versión
  // afinada), el sello lo ennegrecería.
  else if (entry.use === "medallon") out.centerArt = { type: "image", href: hasThin(fig) && fig.thinHref ? fig.href : stamp, scale: s.centerArtScale, ...fitOf(fig) };
  return out;
}

function aiListCount() {
  return userFigures.filter(m => m.use && m.use !== "ninguno" && isAiImage(m)).length;
}
const AI_NOTICE = "Al publicar en KDP, marca las imágenes como «generadas con IA»";
// Aviso al descargar una página suelta cuya imagen (o adorno de fondo) es de IA
function warnAiPage() {
  const active = userFigures[activeFigure];
  const used = userFigures.filter(m => m.use === "extra" || (m === active && m.use && m.use !== "ninguno"));
  if (used.some(isAiImage)) showToast(`🤖 Esta página lleva imágenes hechas con IA. ${AI_NOTICE}.`, "warning", "exclamation-triangle", 12000);
}

// «Afinar el trazo de las figuras a página completa» (Libro, paso 3). Activado por defecto.
function thinOn() {
  return !!document.getElementById("bookFigureThin")?.checked;
}
// Prepara las versiones afinadas de las figuras indicadas (todas las de página si no se indican)
async function ensureThinFigures(list = userFigures) {
  if (!thinOn()) return;
  for (const m of list) {
    if (m?.fig && !m.fig.fullPage && (m.use === "figura" || !m.fig.noPage) && !hasThin(m.fig)) {
      try { await withThinInk(m.fig); } catch (e) { console.warn("Afinado de ilustración:", e); }
    }
  }
}

function getCurrentDoc() {
  return createDoc({
    preset: state.preset,
    seed: state.seed,
    marginMm: 10,
  });
}

function updateGeneratorUI() {
  const isRadial = state.generatorType === "radial";
  const isLayers = state.generatorType === "layers";

  // Tope de pétalos de cada motor: más allá el deslizador se movía sin cambiar el dibujo
  if (petalsEl) {
    petalsEl.max = isRadial ? 48 : 32;
    if (state.petals > petalsEl.max) state.petals = petalsEl.max;
    petalsEl.value = state.petals;
  }

  if (layersAccordionItem) layersAccordionItem.style.display = isLayers ? "block" : "none";
  
  if (imageAccordionItem) imageAccordionItem.style.display = isLayers ? "block" : "none";
  // Composición, marco y medallón sólo existen en el motor clásico
  const isClassic = state.generatorType === "classic";
  if (centerArtAccordionItem) centerArtAccordionItem.style.display = isClassic ? "flex" : "none";
  const needClassic = document.getElementById("imagesNeedClassic"); // aviso con botón para cambiar de motor
  if (needClassic) needClassic.style.display = isClassic ? "none" : "block";
  // Controles que sólo atiende el motor radial: ocultarlos evita mover sliders sin efecto
  if (organicEl) organicEl.style.display = isRadial ? "block" : "none";
  if (kaleidoscopeEl) kaleidoscopeEl.style.display = isRadial ? "block" : "none";
  const compBox = document.getElementById("bookCompBox");
  if (compBox) compBox.style.display = document.getElementById("bookVary")?.checked !== false ? "grid" : "none";
  // En el clásico el espacio separa lo que rodea al mandala: centrado no hay nada que separar
  document.getElementById("spacing").style.display = isClassic && state.composition === "centro" ? "none" : "block";
  if (compositionEl) compositionEl.style.display = isClassic ? "block" : "none";
  if (frameStyleEl) frameStyleEl.style.display = isClassic ? "block" : "none";
  
  if (spiroEnabledEl) spiroEnabledEl.style.display = isRadial ? "block" : "none";
}

const LAYER_PRESETS = {
  equilibrado: [0.85, 0.75, 0.8, 0.7, 0.55, 0.8, 0.65, 0.35],
  centro: [1.0, 0.9, 0.75, 0.5, 0.3, 0.15, 0.05, 0.0],
  borde: [0.0, 0.1, 0.3, 0.5, 0.7, 0.85, 0.95, 1.0],
  alterno: [0.9, 0.2, 0.9, 0.2, 0.9, 0.2, 0.9, 0.2],
};

let renderRafId = null;
let debounceTimer = null;

function scheduleRender(immediate = false) {
  if (renderRafId) cancelAnimationFrame(renderRafId);
  if (debounceTimer) clearTimeout(debounceTimer);

  if (immediate) {
    render();
    setStateToURL(state);
    historyMan.push(state);
    updateUndoRedoButtons();
    return;
  }

  renderRafId = requestAnimationFrame(() => {
    render();
    renderRafId = null;
    debounceTimer = setTimeout(() => {
      setStateToURL(state);
      historyMan.push(state);
      updateUndoRedoButtons();
      debounceTimer = null;
    }, 200);
  });
}

function update() {
  scheduleRender(true);
}

function debouncedRender() {
  scheduleRender(false);
}

function updateImmediate() {
  scheduleRender(true);
}

// La figura activa necesita su versión afinada: se prepara aparte y se vuelve a dibujar
let thinPending = false;
function prepareActiveThin() {
  const m = userFigures[activeFigure];
  if (thinPending || !thinOn() || !m?.fig || hasThin(m.fig) || m.use !== "figura") return;
  thinPending = true;
  withThinInk(m.fig).catch(e => console.warn("Afinado de ilustración:", e))
    .finally(() => { thinPending = false; if (hasThin(m.fig)) scheduleRender(); });
}

// Los deslizadores muestran su valor en la etiqueta (Shoelace sólo lo enseña al arrastrar)
function refreshRangeLabels() {
  document.querySelectorAll("#sidebar sl-range[label]").forEach(r => {
    if (!r.dataset.baseLabel) r.dataset.baseLabel = r.getAttribute("label");
    const v = Number(r.value);
    if (!Number.isFinite(v)) return;
    const step = Number(r.step) || 1;
    const txt = step >= 1 ? String(Math.round(v)) : v.toFixed(step >= 0.1 ? 1 : 2).replace(".", ",");
    const label = `${r.dataset.baseLabel}: ${txt}`;
    if (r.label !== label) r.label = label;
  });
}
document.addEventListener("sl-input", (e) => { if (e.target?.tagName === "SL-RANGE") refreshRangeLabels(); });

// El menú de «Diseñar» enseña en cada fila lo que hay elegido
function refreshDesignMenu() {
  const nameOf = (id) => {
    const el = document.getElementById(id);
    return (el?.querySelector(`sl-option[value="${el.value}"]`)?.textContent || "").split(/ \(| - |: /)[0].trim();
  };
  const set = (id, parts) => { const el = document.getElementById(id); if (el) el.textContent = parts.filter(Boolean).join(", "); };
  set("menuStyle", [nameOf("styleMode"), nameOf("coloringPreset").toLowerCase()]);
  set("menuShape", [`${state.petals} pétalos`]);
  set("menuStroke", [`${Number(state.strokeWidth).toFixed(2).replace(".", ",")} mm`]);
  set("menuEngine", [nameOf("generatorType")]);
  set("menuExport", [nameOf("pageLayout")]);
}
document.getElementById("pageLayout")?.addEventListener("sl-change", refreshDesignMenu);

// «1 imagen», «3 imágenes»: sin «(s)» en los textos
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Generador del motor elegido, con lo que cada motor necesita además de buildOpts().
// Lo usan la vista previa y todas las descargas de página.
function runGenerator(doc, opts, s = state) {
  if (s.generatorType === "radial") {
    generateMandalaRadial(doc, {
      ...opts,
      spiroEnabled: s.spiroEnabled,
      spiroR: 60,
      spiror: 25,
      spiroDistance: 14,
      spiroResolution: 500,
      spiroMode: "hypo"
    });
  } else if (s.generatorType === "classic") {
    generateMandalaClassic(doc, opts);
  } else {
    generateMandalaLayers(doc, {
      ...opts,
      imagePoints: s === state ? currentImagePoints : [], // la foto no se guarda con el diseño
      imageScale: s.imageScale,
      imageIntensity: s.imageIntensity,
      imageMirror: s.imageMirror,
    });
  }
}

/**
 * SVG del diseño actual. Es la ÚNICA vía para la vista previa, el SVG, el PNG y el PDF de
 * página: antes el PDF se generaba aparte, en un cuadrado, y salía otro dibujo.
 * Las descargas la llaman sin argumentos: calidad alta y sin guías, se vea lo que se vea.
 */
function designSvg({ quality = "high", guides = false } = {}) {
  const doc = getCurrentDoc();
  const [scaleComplexity, scalePetals] = { low: [0.45, 0.6], medium: [0.75, 0.8] }[quality] || [1, 1];
  const base = buildOpts(state);
  const opts = {
    ...base,
    petals: evenPetals(state.petals * scalePetals),
    complexity: Math.max(20, Math.round(base.complexity * scaleComplexity)),
  };

  paintDesign(doc, opts);
  if (guides && state.layoutMode === "single") doc.body.push(guidesPath(doc.page, opts.petals));
  return renderDocToSvgString(doc);
}

// Dibuja un diseño (el de la pantalla, un favorito…) en la hoja. inBook: dentro del margen de KDP
function paintDesign(doc, opts, s = state, inBook = false) {
  const { wMm, hMm } = doc.page;
  // Modo Collage
  if (s.layoutMode !== "single") {
    const cols = s.layoutMode === "grid2x2" ? 2 : 3;
    const edge = inBook ? doc.page.marginMm : 4;
    const margin = edge + 4;
    const cellW = (wMm - margin * (cols + 1)) / cols;
    const cellH = (hMm - margin * (cols + 1)) / cols;
    const cellR = Math.min(cellW, cellH) / 2 - 4;
    for (let idx = 0; idx < cols * cols; idx++) {
      const center = { x: margin + cellW * (idx % cols + 0.5), y: margin + cellH * (Math.floor(idx / cols) + 0.5) };
      const seed = s.seed + idx;
      const subDoc = createDoc({ preset: state.preset, seed, marginMm: 4 });
      // Por runGenerator: antes el collage perdía el espirógrafo y la foto
      runGenerator(subDoc, {
        ...opts, seed, center, radius: cellR, centerMm: center, radiusMm: cellR, includeFrames: false, pageBorder: false,
      }, s);
      for (const d of subDoc.defs) if (!doc.defs.includes(d)) doc.defs.push(d);
      doc.body.push(...subDoc.body);
    }
    if (s.pageBorder) { // un solo borde para toda la página
      const m = edge;
      doc.body.push(new PathBuilder().moveTo(m, m).lineTo(wMm - m, m).lineTo(wMm - m, hMm - m).lineTo(m, hMm - m).close()
        .toPath({ stroke: "#000", strokeWidthMm: 0.5, fill: "none" }));
    }
    return;
  }

  runGenerator(doc, opts, s);
}

// Guías estructurales (sólo en pantalla): ejes y anillos cada 15 mm
function guidesPath(page, petals) {
  const center = { x: page.wMm / 2, y: page.hMm / 2 };
  const R = Math.min(page.wMm, page.hMm) / 2 - (page.marginMm || 10) - 5;
  const pb = new PathBuilder();
  for (let i = 0; i < petals; i++) {
    const a = (Math.PI * 2 * i) / petals - Math.PI / 2; // como los motores: el primer pétalo mira arriba
    pb.moveTo(center.x, center.y);
    pb.lineTo(center.x + Math.cos(a) * R, center.y + Math.sin(a) * R);
  }
  const ring = (r) => {
    pb.moveTo(center.x + r, center.y);
    for (let j = 1; j < 48; j++) pb.lineTo(center.x + Math.cos((Math.PI * 2 * j) / 48) * r, center.y + Math.sin((Math.PI * 2 * j) / 48) * r);
    pb.close();
  };
  for (let r = 15; r <= R; r += 15) ring(r);
  ring(R);
  return pb.toPath({ stroke: "#79747E", strokeWidthMm: 0.15, fill: "none" })
    .replace("<path ", '<path id="guides-layer" stroke-dasharray="1,1" style="opacity:0.4; pointer-events:none;" ');
}

const designScore = (svg) => commercialScore(measureSvg(svg), { strokeWidthMm: state.strokeWidth, minCellAreaMm2: state.minCellArea }).score;

function render() {
  prepareActiveThin();
  refreshRangeLabels();
  updateGeneratorUI();
  updateUndoRedoButtons();
  if (bookPreview?.active()) { bookPreview.schedule(); return; }
  refreshDesignMenu();

  const svgStr = designSvg({ quality: state.previewQuality, guides: state.showGuides });
  stage.innerHTML = svgStr;
  pathsText.textContent = String(stage.querySelector("svg")?.querySelectorAll("path").length || 0);

  if (commercialScoreEl) {
    const scoreLabelEl = document.getElementById("commercialScoreLabel");
    if (state.layoutMode === "single") {
      const score = designScore(svgStr);
      commercialScoreEl.textContent = String(score);
      commercialScoreEl.style.color = score >= 80 ? "var(--state-ok)" : score >= 60 ? "var(--state-warn)" : "var(--state-bad)";
      // El color no basta (daltonismo, WCAG 1.4.1): también una palabra
      if (scoreLabelEl) scoreLabelEl.textContent = score >= 80 ? "· buena" : score >= 60 ? "· regular" : "· floja";
    } else {
      // Un collage no se puntúa: antes se quedaba a la vista la nota del dibujo anterior
      commercialScoreEl.textContent = "—";
      commercialScoreEl.style.color = "";
      if (scoreLabelEl) scoreLabelEl.textContent = "";
    }
  }

  // Track recent seeds
  if (!recentSeeds.includes(state.seed)) {
    recentSeeds.unshift(state.seed);
    if (recentSeeds.length > 20) recentSeeds.pop();
  }

  updateUndoRedoButtons();
}

function updateUndoRedoButtons() {
  if (undoBtn) undoBtn.disabled = !historyMan.canUndo();
  if (redoBtn) redoBtn.disabled = !historyMan.canRedo();
}

// Pone un diseño guardado o reciente. Pasa por el historial: se puede deshacer.
function loadDesign(design) {
  sanitizeState(Object.assign(state, design));
  bindUI();
  showTab("disenar"); // un favorito abierto desde el libro no se veía
  update();
}

async function refreshGallery() {
  let favorites = [];
  try { favorites = await getFavorites(); } catch (e) { console.error("No se pudieron leer los favoritos:", e); }
  galleryContainer.innerHTML = "";
  recentContainer.innerHTML = "";

  if (favorites.length === 0) {
    galleryContainer.innerHTML = "<p class='hint' style='grid-column: 1/-1; text-align: center;'>Todavía no hay favoritos. Pulsa «Guardar» cuando un diseño te guste y aparecerá aquí.</p>";
  }
  favorites.forEach(fav => {
    const name = `Diseño nº ${Number(fav.state?.seed) >>> 0}`;
    const styleName = styleModeEl?.querySelector(`sl-option[value="${String(fav.state?.styleMode || "").replace(/[^a-z]/g, "")}"]`)?.textContent?.trim() || "";
    const card = document.createElement("div");
    card.className = "favorite-card";
    card.innerHTML = `
      <button type="button" class="favorite-thumb load-fav" aria-label="Abrir ${name}"></button>
      <div class="hint">${name}${styleName ? ` · ${escapeXml(styleName)}` : ""}</div>
      <div style="display: flex; gap: 4px; align-items: center;">
        <sl-button size="small" variant="primary" style="flex: 1;" class="load-fav">Abrir</sl-button>
        <sl-icon-button name="trash" label="Eliminar ${name}" class="delete-fav"></sl-icon-button>
      </div>`;
    const thumb = card.querySelector(".favorite-thumb");
    if (fav.thumbnail?.trim().startsWith("<svg")) { // favoritos antiguos: guardaban el SVG
      thumb.innerHTML = fav.thumbnail;
      thumb.querySelector("svg")?.removeAttribute("width");
      thumb.querySelector("svg")?.removeAttribute("height");
    } else if (fav.thumbnail) {
      thumb.append(Object.assign(document.createElement("img"), { src: fav.thumbnail, alt: "" }));
    }
    card.querySelectorAll(".load-fav").forEach(b => { b.onclick = () => { loadDesign(fav.state); galleryDrawer.hide(); }; });
    card.querySelector(".delete-fav").onclick = async () => {
      const ok = await showConfirm(`¿Eliminar ${name} de tus favoritos? No se puede deshacer.`, { title: "Eliminar favorito", confirmLabel: "Eliminar", variant: "danger" });
      if (!ok) return;
      await deleteFavorite(fav.id);
      refreshGallery();
    };
    galleryContainer.appendChild(card);
  });

  // Últimos diseños vistos en esta sesión
  recentSeeds.forEach(seed => {
    const btn = Object.assign(document.createElement("button"), { type: "button", className: "recipe-pill", textContent: String(seed) });
    if (seed === state.seed) btn.setAttribute("aria-current", "true");
    btn.onclick = () => { loadDesign({ seed }); refreshGallery(); };
    recentContainer.appendChild(btn);
  });
}

function figureSettings() {
  const val = (id, d) => { const el = document.getElementById(id); return el ? el.value : d; };
  return {
    mode: val("medallionMode", "colores"),
    threshold: parseFloat(val("medallionThreshold", 110)) || 110,
    detail: parseFloat(val("medallionDetail", 0.5)),
    bgTol: parseFloat(val("figureBgTol", 26)) || 26,
    removeBackground: document.getElementById("figureRemoveBg")?.checked ?? true,
    bgFromBottom: document.getElementById("figureBgBottom")?.checked ?? false,
    simplify: parseFloat(val("figureSimplify", 0.3)),
    keepMain: document.getElementById("figureKeepMain")?.checked ?? true,
  };
}

// ¿Lista para el uso elegido? (resolución, fondo, texto, detalle, interior, derechos)
function figureStatus(m) {
  return checkFigure(m.fig, m.use || "ninguno", { rightsConfirmed: m.rightsConfirmed, source: m.source });
}

// Lista de verificación de la imagen seleccionada, con fuente y derechos editables
function renderFigureChecks() {
  const box = document.getElementById("figureChecks");
  if (!box) return;
  const m = userFigures[activeFigure];
  if (!m) { box.innerHTML = ""; return; }
  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  box.innerHTML = `<div style="font-weight:600;margin-top:6px;">${esc(figureLabel(m.name) || `Imagen ${userFigures.indexOf(m) + 1}`)}</div>
    <label style="display:block;margin:4px 0;">Fuente (URL, libro u «obra propia»)
      <input id="figSource" type="text" value="${esc(m.source)}" style="width:100%;box-sizing:border-box;padding:4px;border-radius:6px;border:1px solid #bbb;"></label>
    <label style="display:flex;gap:6px;align-items:center;"><input id="figRights" type="checkbox" ${m.rightsConfirmed ? "checked" : ""}> Confirmo que es de dominio público o mía</label>
    <label style="display:flex;gap:6px;align-items:center;"><input id="figAi" type="checkbox" ${isAiImage(m) ? "checked" : ""}> Hecha con IA (hay que declararlo)</label>
    ${checklistHtml(figureStatus(m), m.use || "ninguno")}`;
  const refresh = () => { renderFigureList(); document.dispatchEvent(new Event("figures-changed")); };
  box.querySelector("#figSource").onchange = (e) => { m.source = e.target.value; refresh(); };
  box.querySelector("#figAi").onchange = (e) => { m.ai = e.target.checked; refresh(); };
  box.querySelector("#figRights").onchange = (e) => { m.rightsConfirmed = e.target.checked; refresh(); };
}

function renderFigureList() {
  const list = document.getElementById("medallionList");
  if (!list) return;
  const req = document.getElementById("figureRequirements");
  if (req && !req.innerHTML) {
    req.innerHTML = REQUIREMENTS_HTML;
    document.head.insertAdjacentHTML("beforeend", `<style>${CHECKLIST_CSS}</style>`);
  }
  list.innerHTML = "";
  userFigures.forEach((m, i) => {
    const wrap = document.createElement("div");
    wrap.style.cssText = "position:relative;display:flex;flex-direction:column;align-items:center;gap:3px;width:96px;";
    const thumb = document.createElement("img");
    thumb.src = m.fig.href;
    const label = figureLabel(m.name) || `Imagen ${i + 1}`;
    thumb.alt = label;
    thumb.title = `${label}: clic para verla en la vista previa`;
    thumb.style.cssText = `width:52px;height:52px;border-radius:8px;object-fit:contain;background:#fff;cursor:pointer;border:2px solid ${i === activeFigure ? "var(--m3-primary, #5D7096)" : "#ccc"};`;
    thumb.onclick = () => { activeFigure = i; renderFigureList(); update(); };
    const del = document.createElement("button");
    del.textContent = "×";
    del.title = "Quitar";
    del.setAttribute("aria-label", `Quitar ${label}`);
    del.style.cssText = "position:absolute;top:-6px;right:16px;width:18px;height:18px;border-radius:50%;border:none;background:#b3261e;color:#fff;font-size:12px;line-height:18px;padding:0;cursor:pointer;";
    del.onclick = () => {
      userFigures.splice(i, 1);
      activeFigure = Math.min(activeFigure, Math.max(0, userFigures.length - 1));
      renderFigureList();
      update();
      document.dispatchEvent(new Event("figures-changed")); // el contador y el libro no se enteraban
    };
    // Uso elegido a mano para esta imagen (también decide si entra en el libro)
    const sel = document.createElement("select");
    sel.setAttribute("aria-label", `Uso de ${label}`);
    sel.style.cssText = "width:96px;font-size:11px;padding:2px;border-radius:6px;";
    for (const [v, t] of FIGURE_USES) sel.add(new Option(t, v, false, (m.use || "ninguno") === v));
    sel.onchange = () => { m.use = sel.value; activeFigure = i; renderFigureList(); update(); document.dispatchEvent(new Event("figures-changed")); };
    // Semáforo: verde lista, rojo no lista, gris sin uso
    const st = figureStatus(m);
    const dot = document.createElement("span");
    const used = (m.use || "ninguno") !== "ninguno";
    dot.textContent = !used ? "· sin uso" : st.ready ? "✅ lista" : "❌ revisar";
    dot.style.cssText = `font-size:10px;color:${!used ? "#6B7480" : st.ready ? "var(--state-ok)" : "var(--state-bad)"};`;
    const cap = document.createElement("span");
    cap.textContent = label;
    cap.title = label;
    cap.style.cssText = "max-width:96px;font-size:11px;line-height:1.2;text-align:center;overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere;";
    wrap.append(thumb, del, cap, sel, dot);
    list.appendChild(wrap);
  });
  renderFigureChecks();
}

async function reprocessImage() {
  if (currentImage) {
    if (imageSpinner) imageSpinner.style.display = "inline-block";
    if (uploadBtn) uploadBtn.loading = true;
    try {
      currentImagePoints = await imgProc.processAsync(currentImage, {
        threshold: state.imageThreshold,
        zoom: state.imageZoom,
        offsetX: state.imageOffsetX,
        offsetY: state.imageOffsetY
      });
      update();
    } catch (err) {
      console.error("Image processing error:", err);
      showToast("No se pudo convertir la foto: " + (err.message || err), "danger", "exclamation-triangle");
    } finally {
      if (imageSpinner) imageSpinner.style.display = "none";
      if (uploadBtn) uploadBtn.loading = false;
    }
  }
}

let reprocessTimeout;
function debouncedReprocessImage() {
  clearTimeout(reprocessTimeout);
  reprocessTimeout = setTimeout(reprocessImage, 200);
}

function compressAndStoreImage(file, callback) {
  const failed = () => showToast(`No se pudo abrir «${file.name}». Usa una imagen JPG, PNG o WebP.`, "danger", "exclamation-triangle", 6000);
  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      let w = img.width;
      let h = img.height;
      const maxDim = 512;
      if (w > maxDim || h > maxDim) {
        if (w > h) {
          h = Math.round((h * maxDim) / w);
          w = maxDim;
        } else {
          w = Math.round((w * maxDim) / h);
          h = maxDim;
        }
      }
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      
      try {
        const compressedDataUrl = canvas.toDataURL("image/jpeg", 0.7);
        sessionStorage.setItem("mandala_uploaded_image", compressedDataUrl);
      } catch (err) {
        console.error("Failed to save compressed image to sessionStorage:", err);
      }
      callback(img);
    };
    img.onerror = failed;
    img.src = event.target.result;
  };
  reader.onerror = failed;
  reader.readAsDataURL(file);
}

function bindUI() {
  presetEl.value = state.preset;
  petalsEl.value = String(state.petals);

  complexityEl.value = String(state.complexity);
  organicEl.value = String(state.organic);

  strokeWidthEl.value = String(state.strokeWidth);
  for (const id of DETAIL_SLIDERS) document.getElementById(id).value = String(state[id]);
  framesEl.checked = state.frames;
  pageBorderEl.checked = state.pageBorder;
  kaleidoscopeEl.checked = state.kaleidoscope;
  texturesEl.checked = state.textures;
  
  // New coloring book features
  if (coloringPresetEl) coloringPresetEl.value = state.coloringPreset;
  if (outlineModeEl) outlineModeEl.checked = state.outlineMode;

  styleModeEl.value = state.styleMode;
  syncStyleModeThumbs();
  if (compositionEl) compositionEl.value = state.composition;
  if (frameStyleEl) frameStyleEl.value = state.frameStyle;
    if (centerArtScaleEl) centerArtScaleEl.value = String(state.centerArtScale);
  const fd = document.getElementById("figureDensity");
  if (fd) fd.value = String(state.figureDensity);
  const fi = document.getElementById("figureFillInside");
  if (fi) fi.checked = state.figureFillInside;
  const fo = document.getElementById("figureFillOutside");
  if (fo) fo.checked = state.figureFillOutside;
  if (!["ninguno", "figura", "medallon"].includes(state.centerArt)) state.centerArt = "ninguno";
  layer1IntensityEl.value = String(state.layer1Intensity);
  layer2IntensityEl.value = String(state.layer2Intensity);
  layer3IntensityEl.value = String(state.layer3Intensity);
  layer4IntensityEl.value = String(state.layer4Intensity);
  layer5IntensityEl.value = String(state.layer5Intensity);
  layer6IntensityEl.value = String(state.layer6Intensity);
  layer7IntensityEl.value = String(state.layer7Intensity);
  layer8IntensityEl.value = String(state.layer8Intensity);

  if (generatorTypeEl) generatorTypeEl.value = state.generatorType;
  if (spiroEnabledEl) spiroEnabledEl.checked = state.spiroEnabled;

  if (previewQualityEl) previewQualityEl.value = state.previewQuality;
  if (layoutModeEl) layoutModeEl.value = state.layoutMode;
  if (pngDpiEl) pngDpiEl.value = String(state.pngDpi);
  if (layerPresetEl) layerPresetEl.value = state.layerPreset;

  structurePresetEl.value = state.structurePreset;
  seedInputEl.value = String(state.seed);

  imageThresholdEl.value = String(state.imageThreshold);
  imageZoomEl.value = String(state.imageZoom);
  imageScaleEl.value = String(state.imageScale);
  imageOffsetXEl.value = String(state.imageOffsetX);
  imageOffsetYEl.value = String(state.imageOffsetY);
  imageIntensityEl.value = String(state.imageIntensity);
  if (imageMirrorEl) imageMirrorEl.checked = state.imageMirror;
  if (showGuidesEl) showGuidesEl.checked = state.showGuides;

  if (listenersBound) return;
  listenersBound = true;

  undoBtn.onclick = () => {
    const prev = historyMan.undo();
    if (prev) {
      Object.assign(state, prev);
      bindUI();
      setStateToURL(state);
      render();
    }
  };

  redoBtn.onclick = () => {
    const next = historyMan.redo();
    if (next) {
      Object.assign(state, next);
      bindUI();
      setStateToURL(state);
      render();
    }
  };

  saveFavBtn.onclick = async () => {
    saveFavBtn.loading = true;
    let thumbnail = null;
    try {
      const { wMm, hMm } = getCurrentDoc().page;
      thumbnail = await svgStringToImageData(designSvg(), 240, Math.round(240 * hMm / wMm));
    } catch (e) {
      console.error("No se pudo crear la miniatura:", e);
    }
    try {
      await saveToFavorites(state, thumbnail);
      showToast("Guardado en «Mis favoritos»", "success", "bookmark-star");
    } catch (e) {
      console.error("No se pudo guardar el favorito:", e);
      showToast("No se pudo guardar en favoritos", "danger", "exclamation-octagon");
    } finally {
      saveFavBtn.loading = false;
    }
  };

  openGalleryBtn.onclick = () => {
    refreshGallery();
    galleryDrawer.show();
  };

  closeGalleryBtn.onclick = () => galleryDrawer.hide();

  seedInputEl.addEventListener("sl-input", () => {
    state.seed = (parseInt(seedInputEl.value, 10) >>> 0) || 0;
  });
  seedInputEl.addEventListener("sl-change", updateImmediate);

  presetEl.addEventListener("sl-change", () => {
    state.preset = presetEl.value;
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    updateImmediate();
  });

  if (generatorTypeEl) {
    generatorTypeEl.addEventListener("sl-change", () => {
      state.generatorType = generatorTypeEl.value || "classic";
      updateImmediate();
    });
  }

  document.getElementById("btnUseClassic")?.addEventListener("click", () => {
    state.generatorType = "classic";
    if (generatorTypeEl) generatorTypeEl.value = "classic";
    updateImmediate();
    document.dispatchEvent(new Event("figures-changed"));
  });

  if (spiroEnabledEl) {
    spiroEnabledEl.addEventListener("sl-change", () => {
      state.spiroEnabled = spiroEnabledEl.checked;
      updateImmediate();
    });
  }

  if (previewQualityEl) {
    previewQualityEl.addEventListener("sl-change", () => {
      state.previewQuality = previewQualityEl.value;
      updateImmediate();
    });
  }

  if (layoutModeEl) {
    layoutModeEl.addEventListener("sl-change", () => {
      state.layoutMode = layoutModeEl.value;
      updateImmediate();
    });
  }

  if (pngDpiEl) {
    pngDpiEl.addEventListener("sl-change", () => {
      state.pngDpi = parseInt(pngDpiEl.value, 10) || 300;
      updateImmediate();
    });
  }

  if (layerPresetEl) {
    layerPresetEl.addEventListener("sl-change", () => {
      const preset = layerPresetEl.value;
      state.layerPreset = preset;
      if (preset !== "custom" && LAYER_PRESETS[preset]) {
        const intensities = LAYER_PRESETS[preset];
        state.layer1Intensity = intensities[0];
        state.layer2Intensity = intensities[1];
        state.layer3Intensity = intensities[2];
        state.layer4Intensity = intensities[3];
        state.layer5Intensity = intensities[4];
        state.layer6Intensity = intensities[5];
        state.layer7Intensity = intensities[6];
        state.layer8Intensity = intensities[7];
        
        // Visually update the UI sliders
        if (layer1IntensityEl) layer1IntensityEl.value = String(state.layer1Intensity);
        if (layer2IntensityEl) layer2IntensityEl.value = String(state.layer2Intensity);
        if (layer3IntensityEl) layer3IntensityEl.value = String(state.layer3Intensity);
        if (layer4IntensityEl) layer4IntensityEl.value = String(state.layer4Intensity);
        if (layer5IntensityEl) layer5IntensityEl.value = String(state.layer5Intensity);
        if (layer6IntensityEl) layer6IntensityEl.value = String(state.layer6Intensity);
        if (layer7IntensityEl) layer7IntensityEl.value = String(state.layer7Intensity);
        if (layer8IntensityEl) layer8IntensityEl.value = String(state.layer8Intensity);
      }
      updateImmediate();
    });
  }

  petalsEl.addEventListener("sl-input", () => {
    state.petals = evenPetals(clampInt(petalsEl.value, 6, 96));
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    debouncedRender();
  });
  petalsEl.addEventListener("sl-change", updateImmediate);

  complexityEl.addEventListener("sl-input", () => {
    state.complexity = clampInt(complexityEl.value, 20, 320);
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    debouncedRender();
  });
  complexityEl.addEventListener("sl-change", updateImmediate);

  organicEl.addEventListener("sl-input", () => {
    state.organic = clampFloat(organicEl.value, 0, 1);
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    debouncedRender();
  });
  organicEl.addEventListener("sl-change", updateImmediate);

  strokeWidthEl.addEventListener("sl-input", () => {
    state.strokeWidth = clampFloat(strokeWidthEl.value, 0.1, 5.0);
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    debouncedRender();
  });
  strokeWidthEl.addEventListener("sl-change", updateImmediate);

  for (const id of DETAIL_SLIDERS) {
    const el = document.getElementById(id);
    el.addEventListener("sl-input", () => {
      state[id] = clampFloat(el.value, ...STATE_RANGES[id]);
      state.structurePreset = "custom";
      structurePresetEl.value = "custom";
      debouncedRender();
    });
    el.addEventListener("sl-change", updateImmediate);
  }

  framesEl.addEventListener("sl-change", () => {
    state.frames = framesEl.checked;
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    updateImmediate();
  });

  pageBorderEl.addEventListener("sl-change", () => {
    state.pageBorder = pageBorderEl.checked;
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    updateImmediate();
  });

  kaleidoscopeEl.addEventListener("sl-change", () => {
    state.kaleidoscope = kaleidoscopeEl.checked;
    updateImmediate();
  });

  showGuidesEl.addEventListener("sl-change", () => {
    state.showGuides = showGuidesEl.checked;
    updateImmediate();
  });

  texturesEl.addEventListener("sl-change", () => {
    state.textures = texturesEl.checked;
    updateImmediate();
  });

  styleModeEl.addEventListener("sl-change", () => {
    state.styleMode = styleModeEl.value;
    syncStyleModeThumbs();
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    updateImmediate();
  });

  for (const [el, key] of [[compositionEl, "composition"], [frameStyleEl, "frameStyle"], /* centerArt refactored */]) {
    if (el) el.addEventListener("sl-change", () => { state[key] = el.value; updateImmediate(); });
  }
  if (centerArtScaleEl) centerArtScaleEl.addEventListener("sl-input", () => {
    state.centerArtScale = clampFloat(centerArtScaleEl.value, 0.3, 0.55);
    update();
  });

  layer1IntensityEl.addEventListener("sl-input", () => {
    state.layer1Intensity = clampFloat(layer1IntensityEl.value, 0, 1);
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    debouncedRender();
  });
  layer1IntensityEl.addEventListener("sl-change", updateImmediate);

  layer2IntensityEl.addEventListener("sl-input", () => {
    state.layer2Intensity = clampFloat(layer2IntensityEl.value, 0, 1);
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    debouncedRender();
  });
  layer2IntensityEl.addEventListener("sl-change", updateImmediate);

  layer3IntensityEl.addEventListener("sl-input", () => {
    state.layer3Intensity = clampFloat(layer3IntensityEl.value, 0, 1);
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    debouncedRender();
  });
  layer3IntensityEl.addEventListener("sl-change", updateImmediate);

  layer4IntensityEl.addEventListener("sl-input", () => {
    state.layer4Intensity = clampFloat(layer4IntensityEl.value, 0, 1);
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    debouncedRender();
  });
  layer4IntensityEl.addEventListener("sl-change", updateImmediate);

  layer5IntensityEl.addEventListener("sl-input", () => {
    state.layer5Intensity = clampFloat(layer5IntensityEl.value, 0, 1);
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    debouncedRender();
  });
  layer5IntensityEl.addEventListener("sl-change", updateImmediate);

  layer6IntensityEl.addEventListener("sl-input", () => {
    state.layer6Intensity = clampFloat(layer6IntensityEl.value, 0, 1);
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    debouncedRender();
  });
  layer6IntensityEl.addEventListener("sl-change", updateImmediate);

  layer7IntensityEl.addEventListener("sl-input", () => {
    state.layer7Intensity = clampFloat(layer7IntensityEl.value, 0, 1);
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    debouncedRender();
  });
  layer7IntensityEl.addEventListener("sl-change", updateImmediate);

  layer8IntensityEl.addEventListener("sl-input", () => {
    state.layer8Intensity = clampFloat(layer8IntensityEl.value, 0, 1);
    state.structurePreset = "custom";
    structurePresetEl.value = "custom";
    debouncedRender();
  });
  layer8IntensityEl.addEventListener("sl-change", updateImmediate);

  const layerSliders = [
    layer1IntensityEl, layer2IntensityEl, layer3IntensityEl, layer4IntensityEl,
    layer5IntensityEl, layer6IntensityEl, layer7IntensityEl, layer8IntensityEl
  ];
  layerSliders.forEach(slider => {
    if (slider) {
      slider.addEventListener("sl-input", () => {
        if (state.layerPreset !== "custom") {
          state.layerPreset = "custom";
          if (layerPresetEl) layerPresetEl.value = "custom";
        }
      });
    }
  });

  imageThresholdEl.addEventListener("sl-input", () => {
    state.imageThreshold = clampInt(imageThresholdEl.value, 10, 240);
    debouncedReprocessImage();
  });
  imageThresholdEl.addEventListener("sl-change", reprocessImage);

  imageZoomEl.addEventListener("sl-input", () => {
    state.imageZoom = clampFloat(imageZoomEl.value, 0.1, 3.0);
    debouncedReprocessImage();
  });
  imageZoomEl.addEventListener("sl-change", reprocessImage);

  imageScaleEl.addEventListener("sl-input", () => {
    state.imageScale = clampFloat(imageScaleEl.value, 0.5, 2.5);
    debouncedRender();
  });
  imageScaleEl.addEventListener("sl-change", updateImmediate);

  imageOffsetXEl.addEventListener("sl-input", () => {
    state.imageOffsetX = clampFloat(imageOffsetXEl.value, -100, 100);
    debouncedReprocessImage();
  });
  imageOffsetXEl.addEventListener("sl-change", reprocessImage);

  imageOffsetYEl.addEventListener("sl-input", () => {
    state.imageOffsetY = clampFloat(imageOffsetYEl.value, -100, 100);
    debouncedReprocessImage();
  });
  imageOffsetYEl.addEventListener("sl-change", reprocessImage);

  imageIntensityEl.addEventListener("sl-input", () => {
    state.imageIntensity = clampFloat(imageIntensityEl.value, 0, 1);
    debouncedRender();
  });
  imageIntensityEl.addEventListener("sl-change", updateImmediate);

  imageMirrorEl.addEventListener("sl-change", () => {
    state.imageMirror = imageMirrorEl.checked;
    updateImmediate();
  });

  uploadBtn.onclick = () => imageUploadEl.click();

  // Mis imágenes: se convierten a contorno y se rellenan con mandalas
  const figUploadEl = document.getElementById("medallionUpload");
  const figUploadBtn = document.getElementById("medallionUploadBtn");
  const packUploadEl = document.getElementById("figurePackUpload");
  const packBtn = document.getElementById("figurePackBtn");
  // Subir o importar NO cambia la página: cada imagen entra como "No usar" hasta que
  // se elige su uso a mano (un paquete conserva el uso elegido en preprocesar.html)
  const updateFiguresBadge = () => {
    // Usos, relleno y exportación sólo sirven con imágenes: sin ellas no se muestran
    document.getElementById("centerArtAccordionItem")?.classList.toggle("has-figures", userFigures.length > 0);
    const badge = document.getElementById("figuresCountBadge");
    if (badge) {
      if (userFigures.length > 0) {
        badge.textContent = String(userFigures.length);
        badge.style.display = "inline-block";
      } else {
        badge.style.display = "none";
      }
    }
  };

  document.addEventListener("figures-changed", updateFiguresBadge);

  const useFigures = () => {
    updateFiguresBadge();
    renderFigureList();
    updateImmediate();
    document.dispatchEvent(new Event("figures-changed"));
  };
  if (figUploadBtn && figUploadEl) {
    figUploadBtn.onclick = () => figUploadEl.click();
    figUploadEl.onchange = async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;
      figUploadBtn.loading = true;
      try {
        for (const file of files) {
          const img = await loadImageFile(file);
          userFigures.push({ name: file.name, img, use: "ninguno", source: "", rightsConfirmed: false, fig: await figureFromImage(img, figureSettings()) });
        }
        activeFigure = userFigures.length - 1;
        useFigures();
      } catch (err) {
        console.error("Figure image error:", err);
        showToast("No se pudo procesar la imagen: " + (err.message || err), "danger", "exclamation-triangle");
      } finally {
        figUploadBtn.loading = false;
        figUploadEl.value = "";
      }
    };
  }
  if (packBtn && packUploadEl) {
    packBtn.onclick = () => packUploadEl.click();
    packUploadEl.onchange = async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const figs = unpackFigures(await file.text());
        for (const f of figs) userFigures.push({ name: f.name, img: null, use: f.use || "ninguno", source: f.source, ai: f.ai, rightsConfirmed: f.rightsConfirmed, fig: await withStamp(f) });
        activeFigure = Math.max(0, userFigures.length - figs.length);
        useFigures();
      } catch (err) {
        showToast("Paquete no válido: " + (err.message || err), "danger", "exclamation-triangle");
      } finally {
        packUploadEl.value = "";
      }
    };
  }

  // Biblioteca de paquetes prediseñados incluidos (carga directa con 1 clic)
  const libraryFiles = {
    animales: { file: "assets/figuras-animales.json", name: "Animales", defaultUse: "figura" },
    marinas: { file: "assets/figuras-marinas.json", name: "Océano y Arrecife", defaultUse: "figura" },
    espacio: { file: "assets/figuras-espacio.json", name: "Espacio y Cosmos", defaultUse: "figura" },
    misticas: { file: "assets/figuras-misticas.json", name: "Místico y Tarot", defaultUse: "figura" },
    mitologia: { file: "assets/figuras-mitologia.json", name: "Mitología y Leyendas", defaultUse: "figura" },
    egipto: { file: "assets/figuras-egipto.json", name: "Egipto Antiguo", defaultUse: "figura" },
    mexico: { file: "assets/figuras-mexico.json", name: "México", defaultUse: "figura" },
    colombia: { file: "assets/figuras-colombia.json", name: "Colombia", defaultUse: "figura" },
    japon: { file: "assets/figuras-japon.json", name: "Japón", defaultUse: "figura" },
    boho: { file: "assets/figuras-boho.json", name: "Boho", defaultUse: "figura" },
    cottagecore: { file: "assets/figuras-cottagecore.json", name: "Cottagecore", defaultUse: "figura" },
    gotico: { file: "assets/figuras-gotico.json", name: "Gótico y brujería", defaultUse: "figura" },
    hongos: { file: "assets/figuras-hongos.json", name: "Hongos del bosque", defaultUse: "figura" },
    insectos: { file: "assets/figuras-insectos.json", name: "Insectos folclóricos", defaultUse: "figura" },
    paginas: { file: "assets/figuras-paginas.json", name: "Láminas completas", defaultUse: "figura" },
    composiciones: { file: "assets/figuras-composiciones.json", name: "Estampillas y coronas", defaultUse: "figura" },
    adornos: { file: "assets/figuras-adornos.json", name: "Adornos para mandalas", defaultUse: "anillos" },
    dinosaurios: { file: "assets/figuras-dinosaurios.json", name: "Dinosaurios", defaultUse: "anillos" },
    naturaleza: { file: "assets/adornos-naturaleza.json", name: "Naturaleza", defaultUse: "extra" },
    infantiles: { file: "assets/adornos-infantiles.json", name: "Infantil", defaultUse: "extra" },
  };

  // Carga varios paquetes de la biblioteca. replace: vacía antes la lista de «Mis imágenes».
  // Cada figura conserva el uso que trae el paquete (los adornos van al fondo).
  const loadLibraryPackages = async (ids, { replace = true } = {}) => {
    const loaded = [];
    const incoming = [];
    for (const pid of ids) {
      const pkg = libraryFiles[pid];
      if (!pkg) continue;
      const res = await fetch(pkg.file);
      if (!res.ok) throw new Error(`«${pkg.name}»: HTTP ${res.status}`);
      const figs = unpackFigures(await res.json());
      for (const f of figs) {
        // «Añadir» dos veces el mismo paquete no duplica las figuras
        if (!replace && userFigures.some(u => u.pkg === pid && u.name === f.name)) continue;
        incoming.push({
          name: f.name,
          img: null,
          use: f.use && f.use !== "ninguno" ? f.use : (pkg.defaultUse || "figura"),
          source: f.source || pkg.name,
          rightsConfirmed: f.rightsConfirmed ?? true,
          fig: await withStamp(f),
          fromLibrary: true,
          pkg: pid,
        });
      }
      loaded.push(pkg.name);
    }
    if (!replace && !incoming.length) return { names: loaded, count: 0, blocked: 0 };
    if (replace) userFigures.length = 0;
    const start = userFigures.length;
    userFigures.push(...incoming);
    activeFigure = userFigures.length ? start : -1;
    useFigures();
    // Las que no pasan la lista de verificación se cargan, pero no entran al libro
    const blocked = incoming.filter(u => !checkFigure(u.fig, u.use, u).ready).length;
    return { names: loaded, count: incoming.length, blocked };
  };
  const showLoadedToast = ({ names, count, blocked }) => {
    if (!count) return showToast(`«${names.join(", ")}» ya estaba en la lista`, "primary", "info-circle");
    const msg = `✓ ${count} ilustraciones cargadas: ${names.join(", ")}`;
    if (blocked) showToast(`${msg}. ${blocked} no entran al libro: mira su lista de verificación`, "warning", "exclamation-triangle", 6000);
    else showToast(msg, "success", "check-circle");
  };

  document.querySelectorAll(".btn-load-pkg").forEach(btn => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      const pkg = libraryFiles[id];
      if (!pkg) return;
      btn.loading = true;
      try {
        const res = await loadLibraryPackages([id], { replace: false });
        // La imagen activa ya decide la página (figura, anillos o medallón): no hace falta
        // cambiar la composición. Fijarla en «figura» rompía el dibujo si la imagen activa
        // pasaba a otro uso, y el autoguardado repetía el fallo al reabrir la app.
        // La lista queda arriba: se lleva la vista hasta ella y no hay que buscarla
        requestAnimationFrame(() => document.getElementById("medallionList")?.scrollIntoView?.({ block: "start" }));
        btn.variant = "success";
        setTimeout(() => { btn.variant = "default"; }, 2000);
        showLoadedToast(res);
      } catch (err) {
        console.error("Error al cargar biblioteca:", err);
        showToast("Error al cargar paquete: " + (err.message || err), "danger", "exclamation-triangle");
      } finally {
        btn.loading = false;
      }
    });
  });

  const btnSetAllFigura = document.getElementById("btnSetAllFigura");
  if (btnSetAllFigura) {
    btnSetAllFigura.addEventListener("click", () => {
      userFigures.forEach(f => { f.use = "figura"; });
      useFigures();
    });
  }

  const btnSetAllAnillos = document.getElementById("btnSetAllAnillos");
  if (btnSetAllAnillos) {
    btnSetAllAnillos.addEventListener("click", () => {
      userFigures.forEach(f => { f.use = "anillos"; });
      useFigures();
    });
  }

  const btnSetAllExtra = document.getElementById("btnSetAllExtra");
  if (btnSetAllExtra) {
    btnSetAllExtra.addEventListener("click", () => {
      userFigures.forEach(f => { f.use = "extra"; });
      useFigures();
    });
  }

  const btnClearFigures = document.getElementById("btnClearFigures");
  if (btnClearFigures) {
    btnClearFigures.addEventListener("click", async () => {
      if (!userFigures.length) return;
      const ok = await showConfirm(`¿Vaciar las ${userFigures.length} imágenes de la lista?`, {
        title: "Vaciar lista de imágenes",
        confirmLabel: "Vaciar lista",
        variant: "danger"
      });
      if (ok) {
        userFigures.length = 0;
        activeFigure = -1;
        useFigures();
        showToast("Lista de figuras vaciada", "neutral", "trash");
      }
    });
  }
  // Cambiar el tipo de imagen o la tolerancia reprocesa las imágenes subidas aquí
  // (las de un paquete ya vienen ajustadas desde preprocesar.html)
  let figTimer;
  const reprocessFigures = () => {
    clearTimeout(figTimer);
    figTimer = setTimeout(async () => {
      for (const m of userFigures) if (m.img) m.fig = await figureFromImage(m.img, figureSettings());
      document.dispatchEvent(new Event("figures-changed"));
      renderFigureList();
      update();
    }, 300);
  };
  ["medallionMode", "medallionThreshold", "medallionDetail", "figureBgTol", "figureRemoveBg", "figureBgBottom", "figureSimplify", "figureKeepMain"].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener("sl-change", reprocessFigures);
  });
  const densityEl = document.getElementById("figureDensity");
  if (densityEl) densityEl.addEventListener("sl-change", () => { state.figureDensity = clampFloat(densityEl.value, 0, 1); update(); });
  for (const [id, key] of [["figureFillInside", "figureFillInside"], ["figureFillOutside", "figureFillOutside"]]) {
    const el = document.getElementById(id);
    if (el) el.addEventListener("sl-change", () => { state[key] = el.checked; update(); });
  }
  const exportPackBtn = document.getElementById("figurePackExport");
  if (exportPackBtn) exportPackBtn.onclick = () => {
    if (!userFigures.length) return;
    // Las figuras de los paquetes de la app ya vienen con ella: guardarlas otra vez llevaba el
    // archivo a ~60 MB con todos los paquetes cargados. Sólo se guardan las imágenes propias.
    const own = userFigures.filter(m => !m.fromLibrary);
    if (!own.length) {
      showToast("Todas las imágenes de la lista son de los paquetes de la app: no hace falta guardarlas, se vuelven a cargar con «Añadir».", "primary", "info-circle", 6000);
      return;
    }
    downloadTextFile("figuras.json", JSON.stringify(packFigures(own.map(m => ({ name: m.name, use: m.use, source: m.source, ai: isAiImage(m), rightsConfirmed: m.rightsConfirmed, ...m.fig })))));
    const skipped = userFigures.length - own.length;
    showToast(`✓ ${own.length === 1 ? "Se guardó" : "Se guardaron"} ${plural(own.length, "imagen propia", "imágenes propias")}` + (skipped ? ` (${skipped === 1 ? "la otra viene" : `las otras ${skipped} vienen`} con la app y no hace falta guardar${skipped === 1 ? "la" : "las"}).` : "."), "success", "download", 6000);
  };
  imageUploadEl.onchange = (e) => {
    const file = e.target.files[0];
    if (file) {
      compressAndStoreImage(file, (img) => {
        currentImage = img;
        reprocessImage();
      });
    }
    imageUploadEl.value = ""; // permite volver a elegir el mismo archivo
  };

  // Las plantillas y niveles se aplican al elegirlos (antes pedían un segundo clic
  // en «Aplicar», y elegir sin aplicar no cambiaba nada)
  structurePresetEl.addEventListener("sl-change", () => {
    state.structurePreset = structurePresetEl.value || "custom";
    if (applyStructurePreset(state.structurePreset)) {
      bindUI();
      update();
    }
  });

  if (coloringPresetEl) {
    coloringPresetEl.addEventListener("sl-change", () => {
      const presetKey = coloringPresetEl.value;
      if (presetKey === state.coloringPreset) return; // bindUI() también dispara sl-change
      const preset = COLORING_PRESETS[presetKey];
      if (preset) {
        Object.entries(preset).forEach(([key, value]) => {
          state[key] = value;
        });
        state.coloringPreset = presetKey;
        bindUI();
        update();
      }
    });
  }
  
  // Outline mode toggle
  if (outlineModeEl) {
    outlineModeEl.addEventListener("sl-change", () => {
      state.outlineMode = outlineModeEl.checked;
      updateImmediate();
    });
  }

  const prevSeedBtn = document.getElementById("prevSeed");
  const nextSeedBtn = document.getElementById("nextSeed");

  if (prevSeedBtn) {
    prevSeedBtn.addEventListener("click", () => {
      state.seed = ((state.seed >>> 0) - 1) >>> 0;
      seedInputEl.value = String(state.seed);
      update();
    });
  }

  if (nextSeedBtn) {
    nextSeedBtn.addEventListener("click", () => {
      state.seed = ((state.seed >>> 0) + 1) >>> 0;
      seedInputEl.value = String(state.seed);
      update();
    });
  }

  regenBtn.addEventListener("click", () => {
    state.seed = randomSeed32() >>> 0;
    seedInputEl.value = String(state.seed);
    update();
  });

  const magicShuffleBtn = document.getElementById("magicShuffle");
  if (magicShuffleBtn) {
    magicShuffleBtn.addEventListener("click", () => {
      // Cambia dibujo, estilo, pétalos, composición y marco, y conserva la dificultad elegida.
      // Prueba varios diseños y se queda con el primero fácil de colorear (o el mejor de ellos).
      const level = COLORING_PRESETS[state.coloringPreset] || {};
      // Siempre motor clásico (los otros dan páginas flojas y esconden composición y marco),
      // salvo que haya una foto puesta, que sólo existe en el motor de capas
      const withPhoto = state.generatorType === "layers" && !!currentImage;
      state.generatorType = withPhoto ? "layers" : "classic";
      state.layoutMode = "single";
      state.structurePreset = "custom";
      let best = null;
      for (let i = 0; i < SHUFFLE_TRIES; i++) {
        state.seed = randomSeed32() >>> 0;
        const rng = mulberry32((state.seed ^ 0x9E3779B9) >>> 0);
        Object.assign(state, {
          styleMode: pick(rng, BOOK_STYLES),
          petals: pick(rng, [8, 12, 12, 16, 16, 20, 24]),
          composition: pick(rng, ["centro", "centro", ...COMPOSITIONS]),
          frameStyle: pick(rng, FRAME_STYLES),
          complexity: clampInt(Math.round((level.complexity ?? state.complexity) * rFloat(rng, 0.85, 1.15)), 20, 320),
        });
        const score = designScore(designSvg());
        if (!best || score > best.score) best = { score, pick: { ...state } };
        if (score >= SHUFFLE_GOOD) break;
      }
      Object.assign(state, best.pick);
      bindUI();
      update();
    });
  }

  // Download menu handler
  const downloadMenu = document.getElementById("downloadMenu");
  if (downloadMenu) {
    downloadMenu.addEventListener("sl-select", async (event) => {
      const item = event.detail.item;
      const id = item.id;

      try {
        if (id === "download") {
          downloadTextFile(`mandala_${state.preset}_seed_${state.seed}.svg`, designSvg());
        } else if (id === "downloadPng") {
          const wanted = Number(state.pngDpi) || 300;
          const filename = `mandala_${state.preset}_seed_${state.seed}_${wanted}dpi.png`;
          const { wMm, hMm } = getCurrentDoc().page;
          const used = await downloadPng(filename, designSvg(), wMm, hMm, wanted);
          if (used < wanted) showToast(`Este equipo no admite ${wanted} DPI; el PNG se guardó a ${used} DPI.`, "warning", "exclamation-triangle", 6000);
          else showToast("PNG descargado", "success", "check-circle");
          warnAiPage();
        } else if (id === "downloadPdf") {
          await downloadManualPdf();
        } else if (id === "share") {
          await shareBtnHandler();
        }
      } catch (error) {
        console.error("Download error:", error);
        showToast("No se pudo descargar: " + (error?.message || error), "danger", "exclamation-triangle");
      }
    });
  }

  const shareBtnHandler = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Mandala Studio',
          text: '¡Mira este mandala que he creado!',
          url: window.location.href,
        });
        console.log('Shared successfully');
      } catch (err) {
        console.log('Share failed', err);
      }
    } else {
      // Fallback: Copy to clipboard
      try {
        await copyText(window.location.href);
        showToast("URL copiada al portapapeles", "success", "clipboard-check");
      } catch {
        showToast("No se pudo copiar el enlace. Cópialo de la barra de direcciones.", "warning", "clipboard");
      }
    }
  };

  // Individual PDF download with flexible layout
  const downloadPdfSidebar = document.getElementById("downloadPdfSidebar");
  const pageLayoutEl = document.getElementById("pageLayout");

  const downloadManualPdf = async () => {
    const doc = getCurrentDoc();
    const { wMm, hMm } = doc.page;
    const layout = (pageLayoutEl.value && pageLayoutEl.value !== "inspirational") ? pageLayoutEl.value : "classic";
    const filename = `mandala_page_${layout}_seed${state.seed}.pdf`;

    // 1. Determine how many mandalas of the current design to print
    let count = 1;
    if (layout === "duo" || layout === "mirror") count = 2;
    if (layout === "trio") count = 3;
    if (layout === "collage") count = 4;

    // 2. Build opts (all same design)
    const batchOpts = Array.from({ length: count }, () => ({ ...buildOpts(state), petals: evenPetals(state.petals) }));

    if (downloadPdfSidebar) {
      downloadPdfSidebar.loading = true;
      downloadPdfSidebar.disabled = true;
    }

    activeExportAbortController = new AbortController();
    if (btnCancelProgress) {
      btnCancelProgress.disabled = false;
      btnCancelProgress.style.display = "inline-block";
    }
    if (progressDialog) {
      if (progressBar) progressBar.value = 0;
      if (progressStatus) progressStatus.textContent = "Iniciando descarga...";
      progressDialog.show();
    }

    try {
      // Una sola página: exactamente el dibujo de la vista previa. Las demás distribuciones
      // repiten el diseño en cuadrados.
      if (layout === "classic") await downloadPdf(filename, designSvg(), wMm, hMm);
      else await downloadBatchPdf(
        filename,
        batchOpts,
        runGenerator,
        wMm,
        hMm,
        layout,
        [], // sin frases ni citas de terceros en lo que se imprime
        {
          signal: activeExportAbortController.signal,
          onProgress: (rendered, total, label) => {
            if (progressDialog && progressBar && progressStatus) {
              const percent = Math.round((rendered / total) * 100);
              progressBar.value = percent;
              progressStatus.textContent = `${label} (${percent}%)`;
            }
          }
        }
      );
      showToast("PDF descargado correctamente", "success", "file-earmark-pdf");
      warnAiPage();
    } catch (error) {
      if (error.name === "AbortError") {
        showToast("Descarga de PDF cancelada.", "neutral", "slash-circle");
      } else {
        console.error("PDF download error:", error);
        showToast("Error al descargar PDF: " + (error.message || "Intenta de nuevo"), "danger", "x-circle");
      }
    } finally {
      activeExportAbortController = null;
      if (downloadPdfSidebar) {
        downloadPdfSidebar.loading = false;
        downloadPdfSidebar.disabled = false;
      }
      if (progressDialog) {
        setTimeout(() => {
          progressDialog.hide();
        }, 400);
      }
    }
  };

  if (downloadPdfSidebar) {
    downloadPdfSidebar.addEventListener("click", downloadManualPdf);
  }

  // Libro completo (Amazon KDP): N mandalas planificados para no repetirse
  const bookBtn = document.getElementById("downloadBook");
  const bookPagesEl = document.getElementById("bookPages");
  const bookTitleEl = document.getElementById("bookTitle");
  const bookSubtitleEl = document.getElementById("bookSubtitle");
  const bookAuthorEl = document.getElementById("bookAuthor");
  const bookVaryEl = document.getElementById("bookVary");
  const bookDifficultyEl = document.getElementById("bookDifficulty");
  // Sólo las imágenes con uso elegido a mano Y que pasan la lista de verificación
  const isPageFigure = (m) => m.use && m.use !== "ninguno" && m.use !== "extra"; // «extra» es decorado, no una página
  const chosenFigures = () => userFigures.filter(m => isPageFigure(m) && figureStatus(m).ready);
  const pendingFigures = () => userFigures.filter(m => isPageFigure(m) && !figureStatus(m).ready);
  // Reverso: "blanco" | "negro" | "ninguno" (doble cara, sin páginas en blanco)
  const bookBackEl = document.getElementById("bookBack");
  const backMode = () => bookBackEl?.value || "blanco";
  const bookTitlePageEl = document.getElementById("bookTitlePage");
  const bookCopyrightEl = document.getElementById("bookCopyright");
  const bookBelongsPageEl = document.getElementById("bookBelongsPage");
  const bookWelcomePageEl = document.getElementById("bookWelcomePage");
  const bookReviewPageEl = document.getElementById("bookReviewPage");
  const bookColorTestEl = document.getElementById("bookColorTest");
  const bookPageNumbersEl = document.getElementById("bookPageNumbers");
  const bookDpiEl = document.getElementById("bookDpi");
  const bookLanguageEl = document.getElementById("bookLanguage");
  const bookPaperEl = document.getElementById("bookPaper");
  const bookFigureThinEl = document.getElementById("bookFigureThin");
  const checkedValues = (sel) => [...document.querySelectorAll(sel)].filter(b => b.checked).map(b => b.value);
  // Miniaturas de cada estilo: una página pequeña del motor clásico, generada al abrir la pestaña.
  // Cada miniatura marca (o desmarca) su casilla; no se guarda nada, se calcula en el navegador.
  const STYLE_LABELS = { sashiko: "Sashiko", floral: "Floral", geometric: "Geométrico", islamico: "Islámico", azteca: "Azteca", yantra: "Yantra", celtico: "Céltico", boho: "Boho" };
  const renderStyleThumbs = () => {
    const box = document.getElementById("styleThumbs");
    if (!box || box.dataset.ready) return;
    box.dataset.ready = "1";
    const pickBox = document.getElementById("styleModeThumbs");
    for (const st of THUMB_STYLES) {
      const doc = createDoc({ preset: "KDP_8_5x11", seed: 4242, marginMm: 12 });
      try { generateMandalaClassic(doc, { ...levelToGeneratorOpts("adulto"), organicLevel: 0.2, textures: false, pageBorder: true, seed: 4242, petals: 16, styleMode: st }); } catch (e) { continue; }
      // El SVG del motor trae su viewBox en mm; sólo hay que quitarle el tamaño fijo para que escale
      const svg = renderDocToSvgString(doc).replace(/(<svg\b[^>]*?)\swidth="[^"]*"/, "$1").replace(/(<svg\b[^>]*?)\sheight="[^"]*"/, "$1");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "style-thumb";
      btn.setAttribute("aria-pressed", "true");
      btn.dataset.style = st;
      btn.title = STYLE_LABELS[st] || st;
      btn.innerHTML = `<span class="style-thumb-art">${svg.replace("<svg ", '<svg style="width:100%;height:auto;display:block" ')}</span><span class="style-thumb-name">${STYLE_LABELS[st] || st}</span>`;
      if (pickBox) {
        // La misma miniatura elige el estilo del diseño en «Diseñar»
        const one = document.createElement("button");
        one.type = "button";
        one.className = "style-thumb";
        one.dataset.styleMode = st;
        one.innerHTML = btn.innerHTML;
        one.addEventListener("click", () => { styleModeEl.value = st; styleModeEl.dispatchEvent(new CustomEvent("sl-change")); });
        pickBox.appendChild(one);
      }
      btn.addEventListener("click", () => {
        const cb = document.querySelector(`.bookStyle[value="${st}"]`);
        if (!cb) return;
        cb.checked = !cb.checked;
        btn.setAttribute("aria-pressed", String(cb.checked));
        btn.classList.toggle("off", !cb.checked);
        cb.dispatchEvent(new CustomEvent("sl-change", { bubbles: true }));
      });
      box.appendChild(btn);
    }
  };
  const syncStyleThumbs = () => document.querySelectorAll(".style-thumb").forEach(btn => {
    const cb = document.querySelector(`.bookStyle[value="${btn.dataset.style}"]`);
    if (!cb) return;
    btn.setAttribute("aria-pressed", String(cb.checked));
    btn.classList.toggle("off", !cb.checked);
  });
  renderStyleThumbs();
  syncStyleThumbs();
  syncStyleModeThumbs();
  document.querySelectorAll(".bookStyle").forEach(cb => cb.addEventListener("sl-change", syncStyleThumbs));

  const setChecked = (sel, values) => {
    if (!Array.isArray(values)) return;
    document.querySelectorAll(sel).forEach(b => { b.checked = values.includes(b.value); });
  };
  // Menús de los paneles: una sección abierta a la vez, para no perderse en una columna larga
  document.getElementById("sidebar")?.addEventListener("sl-show", (e) => {
    const section = e.target;
    if (!section?.matches?.(".menu-section")) return;
    for (const other of section.parentElement.children) if (other !== section && other.open) other.open = false;
  });
  // La recién abierta queda arriba. También al terminar de plegarse la anterior, que mueve la página
  for (const type of ["sl-after-show", "sl-after-hide"]) document.getElementById("sidebar")?.addEventListener(type, (e) => {
    if (e.target?.matches?.(".menu-section")) [...e.target.parentElement.children].find(x => x.open)?.scrollIntoView({ block: "start" });
  });
  const openBookStep = (stepNumber) => {
    const details = document.getElementById(`stepDetails${stepNumber}`);
    if (details) details.open = true;
  };
  const bookProductProfileEl = document.getElementById("bookProductProfile");
  const bookThemeEl = document.getElementById("bookTheme");
  const themeActionBox = document.getElementById("themeActionBox");
  const themeDescText = document.getElementById("themeDescText");
  const btnApplyThemePackage = document.getElementById("btnApplyThemePackage");
  const btnLoadBookPkgs = document.getElementById("btnLoadBookPkgs");
  const bookFigureShareEl = document.getElementById("bookFigureShare");
  const bookMixUsesEl = document.getElementById("bookMixUses");
  const bookPkgBoxes = () => [...document.querySelectorAll(".bookPkg")];
  const checkedBookPkgs = () => bookPkgBoxes().filter(b => b.checked).map(b => b.value);
  const bookSummaryEl = document.getElementById("bookSummary");

  const bookCount = () => Math.min(120, Math.max(1, parseInt(bookPagesEl?.value, 10) || 1));
  // Páginas sorprendentes: se suman a los mandalas normales
  const bookGrowthEl = document.getElementById("bookGrowth");
  const bookMysteryEl = document.getElementById("bookMystery");
  const bookMysteryThemeEl = document.getElementById("bookMysteryTheme");
  const bookMysteryVolumeEl = document.getElementById("bookMysteryVolume");
  // Cuántos volúmenes sin repetir salen con el tema y la cantidad elegidos
  const refreshSeriesHelp = () => {
    if (!bookMysteryVolumeEl) return;
    const size = mysteryPool(bookMysteryThemeEl?.value, MYSTERY_KEYS).length;
    const n = Math.max(0, Math.min(41, parseInt(bookMysteryEl?.value, 10) || 0));
    const vol = Math.max(0, parseInt(bookMysteryVolumeEl.value, 10) || 0);
    const fit = n ? Math.floor(size / n) : 0;
    bookMysteryVolumeEl.helpText = !n ? "0 = figuras al azar."
      : n > size ? `⚠️ El tema sólo tiene ${size} figuras: en este libro habrá repetidas.`
      : vol > fit ? `⚠️ El tema da ${fit} volúmenes de ${n} sin repetir: el volumen ${vol} repite figuras de los primeros.`
      : `0 = al azar. El tema tiene ${size} figuras: ${fit} volúmenes de ${n} sin repetir (mismo tema y cantidad en todos).`;
  };
  const bookNatureEl = document.getElementById("bookNature");
  const bookMuralEl = document.getElementById("bookMural");
  const bookMuralColsEl = document.getElementById("bookMuralCols");
  const bookMuralRowsEl = document.getElementById("bookMuralRows");
  const bookMuralCustomEl = document.getElementById("bookMuralCustom");
  const bookMuralTotalEl = document.getElementById("bookMuralTotal");
  const muralFromUI = () => parseMuralSize(bookMuralEl?.value, bookMuralColsEl?.value, bookMuralRowsEl?.value);
  // Muestra las casillas de «Otro tamaño…» y cuántas hojas saldrán
  const refreshMuralUI = () => {
    const custom = bookMuralEl?.value === "custom", m = muralFromUI();
    if (bookMuralCustomEl) bookMuralCustomEl.style.display = custom ? "flex" : "none";
    if (bookMuralTotalEl) bookMuralTotalEl.textContent = m
      ? `Mural de ${m.cols}×${m.rows}: ${m.cols * m.rows} hojas para colorear y recortar, más 1 hoja guía.`
      : (custom ? "Elige al menos 2 hojas en total (de 1 a 6 por lado)." : "");
  };
  const specialOpts = () => {
    const mural = muralFromUI();
    return {
      growth: Math.max(0, Math.min(3, parseInt(bookGrowthEl?.value, 10) || 0)),
      mystery: Math.max(0, Math.min(41, parseInt(bookMysteryEl?.value, 10) || 0)),
      mysteryTheme: bookMysteryThemeEl?.value || "todas",
      mysteryVolume: Math.max(0, parseInt(bookMysteryVolumeEl?.value, 10) || 0),
      nature: !!bookNatureEl?.checked,
      mural,
    };
  };
  // Capítulos temáticos: estilos y pesos del libro (los mismos que usa el plan)
  // BESTSELLER_STYLE_W se importa desde bookPlan.js (fuente única de verdad)
  const bookChaptersEl = document.getElementById("bookChapters");
  const resolveBookStyleConfig = () => {
    const vary = !!bookVaryEl?.checked;
    const prof = vary && bestSeller() ? bestSellerProfile(state.preset) : null;
    if (prof) {
      prof.styles = Object.keys(BESTSELLER_STYLE_W);
      prof.styleWeights = Object.values(BESTSELLER_STYLE_W);
    }
    const prodKey = bookProductProfileEl?.value || "none";
    const prod = prodKey !== "none" ? PRODUCT_PROFILES[prodKey] : null;
    const themeKey = bookThemeEl?.value || "none";
    const theme = themeKey !== "none" ? BOOK_THEMES[themeKey] : null;

    let styles = vary ? (prof?.styles ?? BOOK_STYLES) : [state.styleMode];
    let styleWeights = prof?.styleWeights ?? null;
    let patternOnly = prof?.patternOnly;
    let useBackground = true;
    let backgrounds = null;

    if (prod) {
      styles = prod.styles;
      styleWeights = prod.styleWeights ?? null;
      if (prod.patternOnly !== undefined) patternOnly = prod.patternOnly;
      if (prod.useBackground !== undefined) useBackground = prod.useBackground;
    }
    if (theme && theme.styles) {
      styles = theme.styles;
      styleWeights = theme.styleWeights ?? null;
      if (Array.isArray(theme.backgrounds) && theme.backgrounds.length) {
        backgrounds = theme.backgrounds;
      }
    }
    // Libro grande: más estilos y pesos más parejos (no si el público elegido fija los suyos)
    if (vary && !prod) ({ styles, styleWeights } = stylesForSize(styles, styleWeights, bookCount()));
    // «Los elijo yo»: los estilos marcados mandan sobre el tema y el público
    if (vary && !bestSeller()) {
      const picked = checkedValues(".bookStyle");
      if (picked.length) {
        const w = styleWeights && styles ? Object.fromEntries(styles.map((st, i) => [st, styleWeights[i]])) : null;
        styles = picked;
        styleWeights = w ? picked.map(st => w[st] ?? 1) : null;
      }
    }
    return { vary, prof, prod, theme, styles, styleWeights, patternOnly, useBackground, backgrounds };
  };
  // Marcos permitidos: los marcados en «Los elijo yo»; si no, los del perfil o todos
  const allowedFrames = (prof) => {
    if (!bestSeller()) {
      const picked = checkedValues(".bookFrame");
      if (picked.length) return { frames: picked, frameWeights: null };
    }
    return { frames: prof?.frames, frameWeights: prof?.frameWeights ?? null };
  };
  const chaptersFor = (regular) => {
    if (!bookChaptersEl?.checked || !bookVaryEl.checked) return [];
    const { styles, styleWeights } = resolveBookStyleConfig();
    return styleWeights
      ? chapterLayout(regular, styles, styleWeights)
      : chapterLayout(regular, styles);
  };
  const layoutFor = (regular) => {
    // Cada capítulo suma su portadilla
    const total = regular + specialPageCount(specialOpts()) + chaptersFor(regular).length;
    const off = bookColorTestEl?.checked ? 1 : 0;
    const doubleSided = backMode() === "ninguno";
    return {
      mandalas: total,
      blankBack: !doubleSided,
      // A doble cara, el mural conserva sus reversos en blanco: se recorta
      keepBack: doubleSided ? muralTilePositions(total, specialOpts()).map(i => i + off) : [],
    titlePage: bookTitlePageEl.checked,
    copyrightPage: !!bookCopyrightEl?.checked,
    belongsPage: !!bookBelongsPageEl?.checked,
    welcomePage: !!bookWelcomePageEl?.checked,
    reviewPage: !!bookReviewPageEl?.checked,
    quotePage: false, // sin frases de terceros
    colorTest: !!bookColorTestEl?.checked,
    };
  };
  // A doble cara, un total impar dejaría la última página en blanco: se añade un mandala
  const regularCount = () => {
    const n = bookCount();
    if (backMode() !== "ninguno") return n;
    // Sin el relleno: bookPageCount siempre devuelve un total par
    const pagesFor = (k) => { const lo = layoutFor(k); return { keep: new Set(lo.keepBack), L: bookLayout({ ...lo, mandalas: lo.mandalas + (lo.colorTest ? 1 : 0), pad: false }) }; };
    const { keep, L } = pagesFor(n);
    if (!keep.size) return L.length % 2 ? n + 1 : n;
    // Con mural, el mandala de más sirve para que sus hojas empiecen a la derecha sin hoja de relleno
    return L.some((q, i) => q.kind === "blank" && L[i - 1]?.kind === "mandala" && !keep.has(L[i - 1].index)) ? n + 1 : n;
  };
  const bookLayoutOpts = () => {
    const lo = layoutFor(regularCount()), { edits } = work();
    if (!edits.list || edits.base !== lo.mandalas) return lo;
    // Con páginas quitadas o añadidas: el total y los reversos del mural salen de la edición
    const off = lo.colorTest ? 1 : 0, tiles = new Set(edits.tiles);
    return { ...lo, mandalas: edits.list.length,
      keepBack: backMode() === "ninguno" ? edits.list.map((u, i) => (tiles.has(u) ? i + off : -1)).filter(i => i >= 0) : [] };
  };
  // El margen depende del grosor del libro (medianil de KDP): se calcula con el total
  const bookMargin = (total) => kdpSafeMarginMm(total, 10);

  // Persistencia de ajustes del libro en localStorage
  const STORAGE_KEY = "mandala_studio_kdp_settings";
  // Ajustes del libro: una sola lista para el navegador (localStorage) y los proyectos
  const SELECT_SETTINGS = { title: "bookTitle", subtitle: "bookSubtitle", author: "bookAuthor", pages: "bookPages",
    difficulty: "bookDifficulty", productProfile: "bookProductProfile", theme: "bookTheme", back: "bookBack",
    dpi: "bookDpi", language: "bookLanguage", paper: "bookPaper", growth: "bookGrowth", mystery: "bookMystery", mysteryTheme: "bookMysteryTheme", mysteryVolume: "bookMysteryVolume",
    mural: "bookMural", muralCols: "bookMuralCols", muralRows: "bookMuralRows", figureShare: "bookFigureShare", designs: "bookProfile" };
  const CHECK_SETTINGS = { titlePage: "bookTitlePage", copyright: "bookCopyright", belongsPage: "bookBelongsPage",
    welcomePage: "bookWelcomePage", reviewPage: "bookReviewPage", colorTest: "bookColorTest",
    pageNumbers: "bookPageNumbers", nature: "bookNature", vary: "bookVary", chapters: "bookChapters",
    mixUses: "bookMixUses", figureFine: "bookFigureThin", autoQuality: "bookAutoQuality" };
  const GROUP_SETTINGS = { compositions: ".bookComp", styles: ".bookStyle", frames: ".bookFrame" };
  let bookTexts = {}; // textos del libro cambiados por el usuario (bookTexts.js)
  const bookLang = () => bookLanguageEl?.value || "es";
  const collectBookSettings = () => {
    const out = { texts: bookTexts };
    for (const [k, id] of Object.entries(SELECT_SETTINGS)) { const el = document.getElementById(id); if (el) out[k] = el.value ?? ""; }
    for (const [k, id] of Object.entries(CHECK_SETTINGS)) { const el = document.getElementById(id); if (el) out[k] = !!el.checked; }
    for (const [k, sel] of Object.entries(GROUP_SETTINGS)) out[k] = checkedValues(sel);
    return out;
  };
  const applyBookSettings = (s) => {
    if (!s || typeof s !== "object") return;
    for (const [k, id] of Object.entries(SELECT_SETTINGS)) { const el = document.getElementById(id); if (el && s[k] !== undefined) el.value = String(s[k]); }
    for (const [k, id] of Object.entries(CHECK_SETTINGS)) { const el = document.getElementById(id); if (el && s[k] !== undefined) el.checked = !!s[k]; }
    for (const [k, sel] of Object.entries(GROUP_SETTINGS)) setChecked(sel, s[k]);
    if (s.texts !== undefined) bookTexts = sanitizeTexts(s.texts);
    // Un tema guardado que ya no existe (p. ej. «navidad», retirado) vuelve a «Sin tema»
    if (bookThemeEl && !BOOK_THEMES[bookThemeEl.value]) bookThemeEl.value = "none";
    refreshMuralUI();
  };
  const saveBookSettings = () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(collectBookSettings())); } catch (e) {}
  };
  const restoreBookSettings = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) applyBookSettings(JSON.parse(raw));
    } catch (e) {}
  };

  // Botones de Canva
  const btnCopyCanva = document.getElementById("btnCopyCanva");
  if (btnCopyCanva) {
    btnCopyCanva.addEventListener("click", () => {
      const total = bookPageCount(bookLayoutOpts());
      const { wMm, hMm } = getCurrentDoc().page;
      const dims = kdpCoverDimensions({ pages: total, trimWidthMm: wMm, trimHeightMm: hMm, paperType: bookPaperEl?.value || "white" });
      const text = `MEDIDAS DE PORTADA KDP PARA CANVA:
- Dimensiones del lienzo: ${dims.totalWidthIn.toFixed(2)} x ${dims.totalHeightIn.toFixed(2)} pulgadas
- En píxeles a 300 DPI: ${dims.widthPx300} x ${dims.heightPx300} px
- Ancho del lomo (spine): ${dims.spineIn.toFixed(3)} pulgadas (${dims.spineMm.toFixed(1)} mm)
- Páginas totales: ${dims.pages}
- Texto en lomo: ${dims.spineTextAllowed ? "Permitido (≥ 80 páginas)" : "No recomendado (< 80 páginas)"}
- Sangrado (bleed): 0.125 pulgadas (3.2 mm) incluido en el tamaño
- Texto del lomo: a 0.0625 pulgadas (1.6 mm) o más de cada borde del lomo
- Código de barras: deja libres 2 × 1.2 pulgadas (50.8 × 30.5 mm) abajo en la contraportada`;
      copyText(text).then(() => {
        btnCopyCanva.variant = "success";
        setTimeout(() => { btnCopyCanva.variant = "default"; }, 2000);
        showToast("Medidas de portada copiadas: pégalas donde las necesites.", "success", "clipboard-check");
      }).catch(() => {
        showToast("No se pudo copiar al portapapeles", "warning", "clipboard");
      });
    });
  }

  const btnDownloadCoverArt = document.getElementById("btnDownloadCoverArt");
  if (btnDownloadCoverArt) {
    btnDownloadCoverArt.addEventListener("click", async () => {
      btnDownloadCoverArt.loading = true;
      try {
        const doc = createDoc({ preset: state.preset, seed: state.seed, marginMm: 0 });
        generateMandalaClassic(doc, { ...buildOpts(state), composition: "centro", frameStyle: "ninguno" });
        const svgStr = renderDocToSvgString(doc);
        const name = (bookTitleEl?.value || "mandala").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "_") || "mandala";
        await downloadPng(`${name}_arte_portada_canva.png`, svgStr, 250, 250, 300);
      } catch (err) {
        console.error("Error al exportar arte de portada:", err);
        showToast("Error al exportar arte: " + (err.message || err), "danger", "exclamation-triangle");
      } finally {
        btnDownloadCoverArt.loading = false;
      }
    });
  }

  // Tarjetas de tema: una muestra de su paquete; eligen en el desplegable oculto, que guarda el valor
  const THEME_CARDS = { none: ["Variado"], oceano: ["Océano", "marinas"], bosque: ["Bosque", "animales"], espacio: ["Espacio", "espacio"], mistico: ["Místico", "misticas"], mitologia: ["Mitología", "mitologia"],
    egipto: ["Egipto", "egipto"], mexico: ["México", "mexico"], colombia: ["Colombia", "colombia"], japon: ["Japón", "japon"], prehistorico: ["Dinosaurios", "dinosaurios"], infantil: ["Infantil", "infantiles"],
    boho: ["Boho", "boho"], cottagecore: ["Cottagecore", "cottagecore"], gotico: ["Gótico", "gotico"], laminas: ["Láminas", "paginas"] };
  const themeCardsEl = document.getElementById("themeCards");
  if (themeCardsEl) for (const [key, [label, pack]] of Object.entries(THEME_CARDS)) {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "theme-card";
    card.dataset.themeCard = key;
    card.title = BOOK_THEMES[key].description;
    card.innerHTML = `<span class="art"${pack ? ` style="background-image:url(assets/miniaturas/${pack}.webp)"` : ""}>${pack ? "" : '<sl-icon name="stars" style="font-size:1.6rem"></sl-icon>'}</span><span>${label}</span>`;
    card.addEventListener("click", () => {
      if (!bookThemeEl) return;
      bookThemeEl.value = key;
      bookThemeEl.dispatchEvent(new CustomEvent("sl-change", { bubbles: true }));
      switchTheme(key);
    });
    themeCardsEl.appendChild(card);
  }

  // Paquetes que propone un tema. En un libro grande, si sus ilustraciones no alcanzan para las páginas
  // que las llevan, se añaden colecciones afines hasta cubrirlas: antes que repetir o quedarse corto
  let proposedPkgs = "";
  const proposePackages = (theme) => {
    const count = (id) => +(document.querySelector(`.bookPkg[value="${id}"]`)?.textContent.match(/\((\d+)\)/)?.[1] || 0);
    // 5 % de holgura: por faltar dos ilustraciones no se cuela otra colección; esas páginas llevan mandala
    const ids = [...theme.packages], need = Math.round(regularCount() * figureShare() * 0.95);
    let have = ids.filter(id => !DECOR_PACKS.includes(id)).reduce((s, id) => s + count(id), 0);
    if (have) for (const id of theme.related || []) { if (have >= need) break; ids.push(id); have += count(id); }
    for (const b of bookPkgBoxes()) b.checked = ids.includes(b.value);
    proposedPkgs = checkedBookPkgs().join();
  };

  const updateThemeActionUI = () => {
    document.querySelectorAll("[data-theme-card]").forEach(c => c.setAttribute("aria-pressed", String(c.dataset.themeCard === (bookThemeEl?.value || "none"))));
    if (!themeActionBox) return;
    const themeKey = bookThemeEl?.value || "none";
    const theme = themeKey !== "none" ? BOOK_THEMES[themeKey] : null;
    if (theme) {
      themeActionBox.style.display = "block";
      // El tema propone sus paquetes; el usuario puede marcar otros antes de cargar
      if (Array.isArray(theme.packages)) {
        proposePackages(theme);
      }
      if (themeDescText) {
        themeDescText.innerHTML = `<b>${escapeXml(theme.name)}:</b> ${escapeXml(theme.description)}`;
      }
    } else {
      themeActionBox.style.display = "none";
    }
  };

  // Título y subtítulo del tema. Los temas están en español: en un libro en otro idioma no se rellenan
  // (sin título, la hoja de título usa el de serie en el idioma del libro). keepOwn: respeta lo que
  // escribió el usuario y sólo cambia un campo vacío o que aún lleve el texto de otro tema.
  const setThemeTitle = (theme, keepOwn) => {
    const spanish = (bookLanguageEl?.value || "es") === "es";
    for (const [el, k] of [[bookTitleEl, "title"], [bookSubtitleEl, "subtitle"]]) {
      if (!el) continue;
      const preset = Object.values(BOOK_THEMES).some(t => t.titlePreset?.[k] === el.value);
      if (keepOwn && el.value && !preset) continue;
      if (theme.titlePreset && spanish) el.value = theme.titlePreset[k] || "";
      else if (preset) el.value = "";
    }
  };

  const applyTheme = async (theme, { keepOwn = false } = {}) => {
    if (btnApplyThemePackage) btnApplyThemePackage.loading = true;
    try {
      setThemeTitle(theme, keepOwn);
      // Los paquetes marcados (el tema marca los suyos al elegirlo; se pueden cambiar). Si nadie los
      // tocó, se recalcula la propuesta: el número de páginas pudo cambiar después de elegir el tema
      if (keepOwn || checkedBookPkgs().join() === proposedPkgs) proposePackages(theme);
      const pkgIds = bookPkgBoxes().length ? checkedBookPkgs() : (theme.packages || []);
      if (pkgIds.length) await loadLibraryPackages(pkgIds);
      else if (userFigures.length) { userFigures.length = 0; activeFigure = -1; useFigures(); }
      updateBookSummary();
      saveBookSettings();
      showToast(theme === BOOK_THEMES.none ? "✓ Libro sin tema" : `✓ Libro configurado con el tema «${theme.name}»`, "success", "stars");
    } catch (err) {
      console.error("Error al aplicar tema:", err);
      showToast("No se pudo cargar el paquete del tema: " + (err.message || err), "danger", "exclamation-triangle");
    } finally {
      if (btnApplyThemePackage) btnApplyThemePackage.loading = false;
    }
  };

  // Tocar una tarjeta cambia el libro entero. Antes sólo cambiaba la tarjeta: el título y las
  // ilustraciones seguían siendo los del tema anterior hasta pulsar «Usar este tema».
  // Las cargas van en fila y sólo cuenta la última tarjeta pulsada.
  let themeQueue = Promise.resolve();
  const switchTheme = (key) => {
    themeQueue = themeQueue.then(async () => {
      if (bookThemeEl.value !== key) return;
      // Con imágenes propias no se sustituye nada sin permiso
      if (userFigures.some(m => !m.fromLibrary)) {
        if (key !== "none") showToast("Tienes imágenes propias: pulsa «Usar este tema en mi libro» para sustituirlas por las del tema", "warning", "exclamation-triangle", 6000);
        return;
      }
      await applyTheme(BOOK_THEMES[key], { keepOwn: true });
    });
    return themeQueue;
  };

  if (btnApplyThemePackage) {
    btnApplyThemePackage.addEventListener("click", () => {
      const key = bookThemeEl?.value || "none";
      if (key !== "none") return applyTheme(BOOK_THEMES[key]);
    });
  }

  if (btnLoadBookPkgs) {
    btnLoadBookPkgs.addEventListener("click", async () => {
      const ids = checkedBookPkgs();
      if (!ids.length) { showToast("Marca al menos un paquete de ilustraciones", "warning", "exclamation-triangle"); return; }
      btnLoadBookPkgs.loading = true;
      try {
        const res = await loadLibraryPackages(ids);
        updateBookSummary();
        showLoadedToast(res);
      } catch (err) {
        console.error("Error al cargar paquetes:", err);
        showToast("No se pudieron cargar los paquetes: " + (err.message || err), "danger", "exclamation-triangle");
      } finally {
        btnLoadBookPkgs.loading = false;
      }
    });
  }

  // Ilustraciones del libro: cuántas páginas llevan una (proporción elegida) y cuáles.
  // Con más ilustraciones que huecos, cada semilla elige otra selección y otro orden: antes
  // entraban siempre las primeras del paquete, en el mismo orden, libro tras libro.
  const figureShare = () => {
    const v = parseFloat(bookFigureShareEl?.value);
    return Number.isFinite(v) && v > 0 ? Math.min(1, v) : 1;
  };
  const bookFigureSlots = (chosen, regular) =>
    chosen.length ? Math.min(chosen.length, Math.max(1, Math.round(regular * figureShare()))) : 0;
  const bookFigureOrder = (chosen, seed) => {
    const rng = mulberry32(((seed >>> 0) ^ 0xF1C0DE5) >>> 0);
    const a = chosen.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  // Las del tema del libro van antes; las de colecciones afines sólo cubren los huecos que queden
  const themeFiguresFirst = (list) => {
    const t = BOOK_THEMES[bookThemeEl?.value];
    if (!t?.related?.length) return list;
    const far = new Set(t.related.map(packTheme)); t.packages.forEach(p => far.delete(packTheme(p)));
    return [...list.filter(m => !far.has(m.fig?.theme)), ...list.filter(m => far.has(m.fig?.theme))];
  };
  const bookFigureUses = (list, seed) =>
    assignFigureUses(list, !!bookMixUsesEl?.checked, mulberry32(((seed >>> 0) ^ 0x05E5F16) >>> 0));

  const updateBookSummary = () => {
    refreshSeriesHelp();
    if (!bookSummaryEl) return;
    const total = bookPageCount(bookLayoutOpts());
    const margin = bookMargin(total);
    const { wMm, hMm } = getCurrentDoc().page;
    const dpi = parseInt(bookDpiEl?.value, 10) || 300;
    const checks = kdpChecklist({ pages: total, marginMm: margin, dpi, maxPages: kdpMaxPages(wMm, hMm, bookPaperEl?.value),
      consecutiveBlanks: blankRun(bookLayout(bookLayoutOpts())) });
    const bad = checks.filter(c => !c.ok);
    bookSummaryEl.innerHTML =
      `${total} páginas · ${wMm}×${hMm} mm · margen ${margin.toFixed(1)} mm · ${dpi} DPI<br>` +
      (bad.length ? bad.map(c => `⚠️ ${c.msg}`).join("<br>") : "✅ Cumple los requisitos de interior de KDP (sin sangrado).");
    // Barra fija: lo esencial siempre a la vista junto al botón de crear
    const stickyEl = document.getElementById("bookStickyInfo");
    if (stickyEl) {
      const fmt = presetEl?.querySelector(`sl-option[value="${state.preset}"]`)?.textContent?.trim() || state.preset;
      stickyEl.textContent = `${total} páginas · ${fmt} · ` + (bad.length ? `⚠️ ${plural(bad.length, "aviso", "avisos")} en «Resumen y portada»` : "✅ cumple KDP");
    }

    // Actualizar medidas para Canva
    const canvaDetailsEl = document.getElementById("canvaCoverDetails");
    if (canvaDetailsEl) {
      const coverDims = kdpCoverDimensions({ pages: total, trimWidthMm: wMm, trimHeightMm: hMm, paperType: bookPaperEl?.value || "white" });
      canvaDetailsEl.innerHTML =
        `<b>Tamaño lienzo Canva:</b> ${coverDims.totalWidthIn.toFixed(2)}″ × ${coverDims.totalHeightIn.toFixed(2)}″ (${coverDims.totalWidthMm.toFixed(1)} × ${coverDims.totalHeightMm.toFixed(1)} mm)<br>` +
        `<b>Píxeles (300 DPI):</b> <code>${coverDims.widthPx300} × ${coverDims.heightPx300} px</code><br>` +
        `<b>Lomo central:</b> ${coverDims.spineIn.toFixed(3)}″ (${coverDims.spineMm.toFixed(1)} mm) · ${coverDims.spineTextAllowed ? "✅ Texto en lomo permitido (≥ 80 págs)" : "⚠️ Sin texto en lomo (< 80 págs)"}`;
    }
    saveBookSettings();
    // Consejos (no bloquean)
    const inTitle = bookTitleEl?.value?.trim() || "", inSub = bookSubtitleEl?.value?.trim() || "";
    const tips = kdpTitleIssues({ title: inTitle, subtitle: inSub }).map(m => `⚠️ ${escapeXml(m)}`);
    const pub = document.getElementById("kdpPublishList");
    if (pub) {
      const q = (v) => `<b>${escapeXml(v)}</b>`, who = bookAuthorEl?.value?.trim();
      pub.innerHTML = [
        `Tinta negra, papel ${bookPaperEl?.value === "cream" ? "crema" : "blanco"}, sin sangrado, tamaño ${(wMm / 25.4).toFixed(2)} × ${(hMm / 25.4).toFixed(2)} in.`,
        bookTitlePageEl?.checked ? `Título idéntico al impreso: ${q(inTitle || resolveTexts(bookTexts, bookLang()).defaultTitle)}${inSub ? `. Subtítulo: ${q(inSub)}` : ""}${who ? `. Autor: ${q(who)}` : ""}.` : "El título y el autor deben coincidir con los de la portada.",
        "No marques «Low-content»: KDP no suele incluir ahí los libros para colorear.",
        aiListCount()
          ? `<b>Declara el uso de IA:</b> tu lista tiene ${plural(aiListCount(), "imagen hecha", "imágenes hechas")} con IA. ${AI_NOTICE}, aunque estén retocadas.`
          : "KDP pide declarar las imágenes creadas con IA, aunque estén retocadas. Las ilustraciones de esta app se dibujaron con ayuda de una IA: indícalo al publicar.",
        "Revisa todas las páginas en el Print Previewer antes de aprobar.",
      ].map(x => `<li>${x}</li>`).join("");
    }
    if (state.preset === "A4") tips.push("💡 8.5×11 in es el formato más común en libros de mandalas. KDP también acepta A4.");
    if (bookCount() < 40) tips.push(`💡 ${bookCount()} mandalas: con menos de 40 el libro puede parecer corto para su precio.`);
    if (backMode() === "ninguno") {
      tips.push("💡 Doble cara: ideal para lápices de colores. Con marcadores la tinta puede traspasar al dibujo del otro lado.");
      if (regularCount() > bookCount()) tips.push(`➕ Se añade 1 mandala (${regularCount()} en total) para que ${specialOpts().mural ? "las hojas del mural caigan a la derecha y se puedan recortar" : "la última página no quede en blanco"}.`);
      const sp0 = specialOpts();
      if (sp0.mural) tips.push(`⚠️ El mural se recorta: sus ${sp0.mural.cols * sp0.mural.rows} hojas conservan el reverso en blanco. Quita el mural si no quieres ninguna página en blanco.`);
    }
    // El libro siempre usa el motor clásico (≈ 82/100 en scripts/bench-book.mjs; capas ≈ 71, radial ≈ 57)
    if (state.generatorType !== "classic") tips.push("💡 El libro se dibuja siempre con el motor «Clásico», el más fácil de colorear: no usará el motor que ves ahora en la vista previa.");
    if (state.strokeWidth < 0.45) tips.push("💡 Trazo fino (< 0,45 mm): bonito en pantalla, pero en papel de KDP se ve gris. Prueba «Adulto · Trazo grueso» o sube el grosor.");
    const sp = specialOpts(), extra = [];
    if (sp.growth) extra.push(`${plural(sp.growth, "mandala que crece", "mandalas que crecen")} (${sp.growth * GROWTH_STAGES} págs.)`);
    if (sp.mystery) extra.push(`${plural(sp.mystery, "misterioso", "misteriosos")} + soluciones`);
    if (sp.nature) extra.push("capítulo de simetrías naturales (4 págs.)");
    if (sp.mural) extra.push(`mural de ${sp.mural.cols}×${sp.mural.rows} hojas + guía`);
    if (extra.length) bookSummaryEl.innerHTML += `<br>✨ ${bookCount()} mandalas + ${extra.join(", ")}.`;
    const chs = chaptersFor(regularCount());
    if (chs.length) bookSummaryEl.innerHTML += `<br>📚 ${chs.length} capítulos con portadilla: ` + chs.map(c => `${escapeXml(pageTexts(bookLang(), pageTextEdits(bookTexts, bookLang())).chapterTitles[c.key] || c.title)} (${c.size})`).join(" · ") + ".";
    if (tips.length) bookSummaryEl.innerHTML += "<br>" + tips.join("<br>");
    const chosen = chosenFigures();
    const info = document.getElementById("bookImagesInfo");
    if (info) {
      // Sólo cuentas: los nombres de las imágenes no se muestran
      const byUse = FIGURE_USES.filter(u => u[0] !== "ninguno" && u[0] !== "extra").map(u => [u[1].toLowerCase(), chosen.filter(m => m.use === u[0]).length]).filter(([, n]) => n);
      const extras = userFigures.filter(m => m.use === "extra" && m.fig).length;
      info.innerHTML = chosen.length
        ? `🖼️ ${plural(chosen.length, "imagen elegida", "imágenes elegidas")} a mano (${byUse.map(([t, n]) => `${n} · ${t}`).join(", ")})`
        : "Ninguna imagen lista: el libro será sólo de mandalas. Para incluir una, elige su uso en la pestaña «Imágenes».";
      if (extras) info.innerHTML += `<br>🌿 ${plural(extras, "ilustración", "ilustraciones")} extra en el decorado de las páginas.`;
      const pend = pendingFigures();
      if (pend.length) info.innerHTML += `<br>❌ ${plural(pend.length, "no entra (no está lista)", "no entran (no están listas)")}. Revisa su lista de verificación en la pestaña «Imágenes».`;
    }
    const slots = bookFigureSlots(chosen, bookCount());
    if (chosen.length > slots) bookSummaryEl.innerHTML += `<br>🎲 ${slots} de ${chosen.length} ilustraciones entran en este libro (otra selección con cada número de diseño).`;

    // Actualizar badges de pasos (1 a 6)
    const prodKey = bookProductProfileEl?.value || "none";
    const prod = prodKey !== "none" ? PRODUCT_PROFILES[prodKey] : null;
    const themeKey = bookThemeEl?.value || "none";
    const theme = themeKey !== "none" ? BOOK_THEMES[themeKey] : null;

    const b1 = document.getElementById("stepBadge1");
    if (b1) b1.textContent = theme ? theme.name : (prod ? prod.name.split("·")[0].trim() : "Variado");

    const b2 = document.getElementById("stepBadge2");
    if (b2) b2.textContent = `${bookCount()} mandalas · ${bestSeller() ? "automático" : "personalizado"}`;

    const b3 = document.getElementById("stepBadge3");
    if (b3) {
      const share = Math.round(parseFloat(bookFigureShareEl?.value || "0.5") * 100);
      b3.textContent = chosen.length ? `${plural(chosen.length, "ilustración", "ilustraciones")} (${share} %)` : "Sin ilustraciones";
    }

    const b4 = document.getElementById("stepBadge4");
    if (b4) {
      const spParts = [];
      if (sp.mystery) spParts.push(plural(sp.mystery, "misterioso", "misteriosos"));
      if (sp.mural) spParts.push(`Mural ${sp.mural.cols}×${sp.mural.rows}`);
      if (sp.growth) spParts.push(`Crece (${sp.growth * 4} págs)`);
      if (sp.nature) spParts.push("Naturaleza");
      b4.textContent = spParts.length ? spParts.join(" · ") : "Estándar";
    }

    const b5 = document.getElementById("stepBadge5");
    if (b5) {
      const titleStr = (bookTitleEl?.value || "").trim();
      const langStr = (bookLanguageEl?.value || "es") === "en" ? "EN" : "ES";
      b5.textContent = `${titleStr || "Sin título"} · ${langStr}`;
    }

    const b7 = document.getElementById("stepBadge7");
    if (b7) b7.textContent = { negro: "Reverso negro", ninguno: "Doble cara" }[backMode()] || "Reverso blanco";

    const b6 = document.getElementById("stepBadge6");
    if (b6) b6.textContent = `${total} págs ${bad.length ? "⚠️ avisos" : "✅ listo"}`;

    const textsInfo = document.getElementById("bookTextsInfo"), nTexts = countTextEdits(bookTexts, bookLang());
    if (textsInfo) textsInfo.textContent = nTexts ? `${plural(nTexts, "texto cambiado", "textos cambiados")} por ti.` : "Derechos, dedicatoria, bienvenida, capítulos, reseña…";

    // Actualizar Ficha de Receta en Vivo (Live Recipe)
    const recipeTotalEl = document.getElementById("recipeTotalPages");
    if (recipeTotalEl) {
      recipeTotalEl.textContent = `${total} págs en total`;
      recipeTotalEl.title = "Páginas del PDF interior: mandalas, páginas extra, portadillas y reversos";
    }

    const recipeBadgesEl = document.getElementById("recipeBadges");
    if (recipeBadgesEl) {
      recipeBadgesEl.innerHTML = "";
      const addPill = (label, icon, stepNum, extraClass = "", show = null) => {
        const pill = document.createElement("button");
        pill.type = "button";
        pill.className = `recipe-pill ${extraClass}`.trim();
        pill.innerHTML = `<sl-icon name="${icon}" aria-hidden="true"></sl-icon> ${escapeXml(label)}`;
        pill.title = "Cambiar";
        pill.setAttribute("aria-label", `${label}: cambiar`);
        pill.addEventListener("click", () => { openBookStep(stepNum); if (show) bookPreview?.show(show); });
        recipeBadgesEl.appendChild(pill);
      };

      addPill(`${bookCount()} Mandalas`, "journal-bookmark", 2);
      const { removed, added } = editCounts(buildBook().autoPlan, work().edits);
      if (removed || added) addPill([added && `+${added}`, removed && `−${removed}`].filter(Boolean).join(" ") + " a mano", "check2-circle", 6);
      if (theme) {
        addPill(theme.name, "stars", 1, "highlight");
      } else if (prod) {
        addPill(prod.name.split("·")[0].trim(), "people", 1);
      }
      if (chosen.length) {
        addPill(`${chosen.length} ilustraciones`, "image", 3);
      }
      if (sp.mystery) {
        addPill(plural(sp.mystery, "misterioso", "misteriosos"), "star-fill", 4, "star", "mystery");
      }
      if (sp.mural) {
        addPill(`Mural ${sp.mural.cols}×${sp.mural.rows}`, "grid-1x2", 4, "", "mural");
      }
      if (sp.growth) {
        addPill(`Mandala que crece (${sp.growth * 4} págs)`, "arrow-up-right-circle", 4, "", "grow");
      }
      if (sp.nature) {
        addPill("Naturaleza", "flower1", 4, "", "nature");
      }
      const backText = backMode() === "negro" ? "Reverso negro" : (backMode() === "ninguno" ? "Doble cara" : "Reverso blanco");
      addPill(backText, "shield-check", 7);
      addPill("Medidas de portada", "palette", 6);
    }
    bookPreview?.schedule();
  };

  // ---------- Plan del libro (compartido por la revisión y la descarga) ----------
  // Composiciones permitidas y su peso: «centro» sale más (es el que más se colorea)
  const COMP_WEIGHTS = { centro: 3, fondo: 2, constelacion: 2, esquinas: 1, gigante: 1, medio: 1 };
  const bookProfileEl = document.getElementById("bookProfile");
  const bestSeller = () => (bookProfileEl?.value || "rentable") === "rentable";
  const allowedCompositions = () => {
    if (bestSeller()) return bestSellerProfile(state.preset).compositions;
    const boxes = [...document.querySelectorAll(".bookComp")];
    const on = boxes.filter(b => b.checked).map(b => b.value);
    return on.length ? on : ["centro"];
  };
  // ---------- Edición final (bookEdits.js) ----------
  // Páginas quitadas, añadidas, movidas, fijadas o cambiadas. Cada combinación de semilla y ajustes
  // que reparte las páginas tiene su propia edición: si cambias un ajuste, la anterior no se pierde
  // y vuelve al deshacer el cambio o con «Recuperar mi edición».
  const works = new Map(); // firma → { overrides, auto, pins, edits, past, future, settings, seed, at }
  const PLAN_SETTINGS = ["pages", "difficulty", "productProfile", "theme", "back", "growth", "mystery", "mysteryTheme", "mysteryVolume", "mural", "muralCols", "muralRows", "designs",
    "titlePage", "copyright", "belongsPage", "welcomePage", "reviewPage", "colorTest", "nature", "vary", "chapters", "compositions", "styles", "frames"];
  const planSettings = () => { const all = collectBookSettings(); return Object.fromEntries(PLAN_SETTINGS.map(k => [k, all[k]])); };
  const planSig = (c = planSettings(), seed = state.seed) => JSON.stringify([seed >>> 0, regularCount(), c.difficulty, c.productProfile, c.theme, c.growth, c.mystery, c.mysteryTheme, c.mysteryVolume,
    c.nature, c.mural === "custom" ? [c.muralCols, c.muralRows] : c.mural, c.vary, c.chapters, c.designs === "personalizada" ? [c.compositions, c.styles, c.frames] : 0]);
  const newWork = () => ({ overrides: new Map(), auto: new Set(), pins: new Set(), edits: emptyEdits(), past: [], future: [], at: 0 });
  const work = () => {
    const sig = planSig();
    let w = works.get(sig);
    if (!w) works.set(sig, w = newWork());
    return w;
  };
  const currentOverrides = () => work().overrides;
  const hasManual = (w) => !!w.edits.list || w.pins.size > 0 || [...w.overrides.keys()].some(k => !w.auto.has(k));
  const snapshot = (w) => JSON.stringify(packEdits(w));
  const cleanDesign = (d) => sanitizeState({ ...DEFAULTS, ...d });
  const WORKS_KEY = "mandala_book_edits";
  const saveWorks = () => {
    try {
      const list = [...works].filter(([, w]) => w.at && (w.overrides.size || hasManual(w))).sort((a, b) => b[1].at - a[1].at).slice(0, 5)
        .map(([sig, w]) => ({ sig, at: w.at, seed: w.seed, settings: w.settings, qc: w.qc, ...packEdits(w) }));
      if (list.length) localStorage.setItem(WORKS_KEY, JSON.stringify(list)); else localStorage.removeItem(WORKS_KEY);
    } catch (e) { console.warn("No se pudo guardar la edición del libro:", e); }
  };
  try {
    for (const d of JSON.parse(localStorage.getItem(WORKS_KEY) || "[]")) {
      works.set(d.sig, { ...newWork(), ...unpackEdits(d, cleanDesign), at: d.at, seed: d.seed, settings: d.settings, qc: d.qc });
    }
  } catch (e) { console.warn("Edición guardada ilegible:", e); }
  // Un paso de edición: se puede deshacer. change recibe la edición y devuelve false si no hay nada que hacer
  const stamp = (w) => Object.assign(w, { at: Date.now(), seed: state.seed >>> 0, settings: planSettings() });
  const commitEdit = (change) => {
    const w = work(), before = snapshot(w);
    if (change(w) === false) return false;
    w.past.push(before);
    w.future = [];
    afterEdit(stamp(w));
    return true;
  };
  const travelEdit = (from, to) => {
    const w = work();
    if (!w[from].length) return;
    w[to].push(snapshot(w));
    Object.assign(w, unpackEdits(JSON.parse(w[from].pop()), cleanDesign));
    afterEdit(stamp(w));
  };
  const undoEdit = () => travelEdit("past", "future"), redoEdit = () => travelEdit("future", "past");
  const afterEdit = () => {
    saveWorks();
    updateReviewInfo();
    updateBookSummary();
    if (reviewDialog?.open) syncEditor();
  };
  // La última edición a mano hecha con otros ajustes, si la hay
  const lostWork = () => {
    const now = work();
    if (hasManual(now)) return null;
    return [...works.values()].filter(w => w !== now && w.settings && hasManual(w)).sort((a, b) => b.at - a.at)[0] || null;
  };

  const buildBook = () => {
    const regular = regularCount();
    const baseSeed = state.seed >>> 0;
    const isClassic = true; // El libro siempre usa el motor clásico (mejor calidad: ≈84 vs 57-71)
    const allChosen = chosenFigures();
    const chosen = bookFigureOrder(themeFiguresFirst(bookFigureOrder(allChosen, baseSeed)).slice(0, bookFigureSlots(allChosen, regular)), baseSeed + 1);
    const chosenUses = bookFigureUses(chosen, baseSeed);
    const vary = bookVaryEl.checked;
    // lang: idioma de los rótulos impresos dentro de las páginas (crece, misterio, mural…)
    const lang = bookLang(), texts = pageTextEdits(bookTexts, lang);
    const base = { ...buildOpts(state), lang, texts };
    const comps = allowedCompositions();
    const {
      prof, prod, theme, styles: stylesToUse, styleWeights: styleWeightsToUse,
      patternOnly: patternOnlyVal, useBackground: useBackgroundVal, backgrounds: backgroundsToUse
    } = resolveBookStyleConfig();
    const baseCompVal = prod?.complexity ?? base.complexity;
    const baseStrokeMm = prod?.strokeBase ?? base.strokeWidthMm;

    // Plan de todo el libro antes de dibujar: sin rachas de estilos ni encuadres repetidos
    const planOpts = {
      count: regular, seed: baseSeed,
      styles: stylesToUse,
      styleWeights: styleWeightsToUse,
      petals: prof?.petals,
      compositions: vary && isClassic ? comps : [state.composition || "centro"],
      compositionWeights: vary && isClassic ? (prof && isClassic ? prof.compositionWeights : comps.map(c => COMP_WEIGHTS[c] ?? 1)) : null,
      frames: vary && isClassic ? allowedFrames(prof).frames : [state.frameStyle || "redondeado"],
      frameWeights: vary && isClassic ? allowedFrames(prof).frameWeights : null,
      difficulty: bookDifficultyEl?.value || "mixta",
      baseComplexity: baseCompVal,
      images: chosen.length,
      fillCentro: vary && isClassic && (({ wMm, hMm }) => hMm > wMm * 1.15 || wMm > hMm * 1.15)(getCurrentDoc().page),
      chapters: chaptersFor(regular),
      patternOnly: patternOnlyVal,
      backgrounds: backgroundsToUse,
      useBackground: useBackgroundVal,
    };
    const regularPlan = planBook(planOpts);
    // Páginas sorprendentes y, en modo progresivo, dificultad creciente en TODO el libro
    const autoPlan = insertChapterDividers(addSpecialPages(regularPlan, {
      seed: baseSeed, ...specialOpts(),
      difficulty: bookDifficultyEl?.value || "progresiva",
      baseComplexity: baseCompVal,
      styles: stylesToUse, styleWeights: styleWeightsToUse,
    }), baseSeed);
    const { overrides, edits, pins } = work();
    const plan = applyEdits(autoPlan, edits, overrides);
    // Motivos de relleno repartidos por todo el libro. Tema de cada página: el del libro; si no hay,
    // el de su ilustración; y en las que no llevan, el que más ilustraciones aporta (constancia)
    const tally = new Map();
    for (const m of chosen) if (motifVocabulary(m.fig?.theme)) tally.set(m.fig.theme, (tally.get(m.fig.theme) || 0) + 1);
    const mainTheme = theme?.scatterTheme || [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] || "general";
    const themeOf = (pg) => {
      const own = !theme && pg.centerArt ? chosen[pg.centerArt.imageIndex]?.fig?.theme : null;
      return motifVocabulary(own) ? own : mainTheme;
    };
    const deal = motifDealer(mulberry32((baseSeed ^ 0x0D15EA5E) >>> 0)), dealt = new Map();
    // Las páginas de un grupo (mural, secuencia) son un solo dibujo: comparten motivos
    const motifKey = (pg) => (pg.special?.group != null ? `g:${pg.special.group}` : pg.uid ?? `s:${pg.seed}`);
    const motifsFor = (pg) => {
      const k = motifKey(pg);
      if (!dealt.has(k)) dealt.set(k, motifDealer(mulberry32((pg.seed ^ 0x0D15EA5E) >>> 0))(themeOf(pg)));
      return dealt.get(k);
    };
    autoPlan.forEach((pg, i) => { const k = motifKey({ ...pg, uid: i }); if (!dealt.has(k)) dealt.set(k, deal(themeOf(pg))); });
    const count = plan.length;
    // Las páginas de un grupo (secuencia que crece, mural) cambian juntas
    const ovKey = (i) => (plan[i].special?.group != null ? `g:${plan[i].special.group}` : plan[i].uid);
    const seedOf = (i) => applyPageOverride(plan[i], overrides.get(ovKey(i))).seed;
    // Soluciones: número de página real de cada mandala misterioso en el PDF
    const solutionEntries = () => {
      const lo = bookLayoutOpts();
      const layout = bookLayout({ ...lo, mandalas: count + (lo.colorTest ? 1 : 0) });
      const off = lo.colorTest ? 1 : 0;
      return plan.map((p, j) => ({ p, j })).filter(({ p }) => p.special?.type === "mystery").map(({ p, j }) => ({
        // El número del misterioso va impreso en su propia página: sirve aunque el libro
        // no lleve números de página
        label: pageTexts(lang).solutionLabel(p.special.n, layout.findIndex(q => q.kind === "mandala" && q.index === j + off) + 1,
          pageTexts(lang).shapes[p.special.shape] || MYSTERY_SHAPES[p.special.shape]?.name || p.special.shape),
        shape: p.special.shape, seed: seedOf(j), complexity: p.complexity,
      }));
    };
    // Las páginas especiales usan el marco de «Diseñar», salvo que se hayan elegido marcos y ése no esté
    const pickedFrames = !bestSeller() && vary ? checkedValues(".bookFrame") : [];
    const specialFrame = pickedFrames.length && !pickedFrames.includes(base.frameStyle) ? pickedFrames[0] : base.frameStyle;
    // Registro de fuentes: qué imagen va en qué página (trazabilidad de derechos)
    const sourceLog = [];

    const makeOpts = (i) => optsFor(plan[i], overrides.get(ovKey(i)), i);
    // Opciones de dibujo de una página. Sin i, es una propuesta que aún no está en el libro
    const optsFor = (pg, ov = null, i = -1) => {
      // «Otro diseño» desplaza la semilla de esa página (o de su grupo) sin tocar las demás
      const seed = applyPageOverride(pg, ov).seed;
      const log = (row) => { if (i >= 0) sourceLog[i] = { mandala: i + 1, ...row }; };
      if (pg.design) {
        // Diseño propio (favorito o el de la pantalla): se dibuja con sus ajustes, en el papel del libro
        const design = { ...pg.design, seed, composition: applyPageOverride(pg, ov).composition };
        const entry = pg.figure ? userFigures.find(m => m.name === pg.figure.name) : null;
        const use = entry ? { ...entry, use: pg.figure.use } : null;
        log({ composition: use ? use.use : design.composition, style: design.styleMode, image: use ? use.name : "", source: use ? use.source : "" });
        return { ...buildOpts(design), ...resolveUserImage(design, use), lang, design, from: pg.from };
      }
      if (pg.special) {
        const special = { ...pg.special };
        if (special.type === "solutions") {
          // Se reparten parejo entre las páginas de soluciones que quedan en el libro
          const all = solutionEntries(), parts = plan.filter(p => p.special?.type === "solutions");
          const size = Math.ceil(all.length / Math.max(1, parts.length)), at = Math.max(0, parts.findIndex(p => p.uid === plan[i]?.uid));
          special.entries = all.slice(at * size, (at + 1) * size);
        }
        const o = { ...base, seed, complexity: pg.complexity, petals: pg.petals, styleMode: pg.styleMode,
          frameStyle: specialFrame,
          strokeWidthMm: pageStrokeMm(baseStrokeMm, pg.strokeScale ?? 1), special,
          ...(pg.silhouette ? { silhouette: pg.silhouette } : {}),
          // El mural se decora con los motivos del tema, como el resto del libro
          motifs: motifsFor(pg) };
        log({ composition: specialLabel(special, texts), style: o.styleMode, image: "", source: "" });
        return o;
      }
      // Mismo redondeo de pétalos que la vista previa en calidad alta (WYSIWYG)
      const o = { ...base, seed, complexity: pg.complexity,
        petals: vary ? pg.petals : evenPetals(state.petals),
        // Página fácil ⇒ línea más gruesa; difícil ⇒ algo más fina (nunca < 0,35 mm)
        strokeWidthMm: pageStrokeMm(baseStrokeMm, pg.strokeScale ?? 1) };
      if (vary) o.styleMode = pg.styleMode;
      // El libro siempre usa el motor clásico (isClassic = true arriba)
      {
        // «Borrar y crear otro» también cambia la silueta y la estructura (applyPageOverride):
        // con las mismas, el reemplazo se parecería demasiado al dibujo descartado
        const ap = applyPageOverride(pg, ov);
        o.composition = ap.composition;
        o.frameStyle = pg.frameStyle;
        if (ap.structure) o.structure = ap.structure;
        if (pg.background) o.background = pg.background;
        if (ap.silhouette) o.silhouette = ap.silhouette;
        // Cada imagen elegida aparece una vez, con el uso que se le asignó a mano;
        // el resto de páginas son mandalas sin imagen
        const k = pg.centerArt ? pg.centerArt.imageIndex : -1;
        const entry = k >= 0 && chosen[k] ? { ...chosen[k], use: chosenUses[k] } : null;
        // Motivos del fondo: los del tema del libro (peces, copos…) en vez de corazones genéricos
        o.motifs = motifsFor(pg);
        Object.assign(o, resolveUserImage(state, entry));
        log({ composition: entry ? entry.use : o.composition, style: o.styleMode, image: entry ? entry.name : "", source: entry ? entry.source : "" });
        return o;
      }
    };
    // Propuestas de página nuevas, con la dificultad de la página de referencia
    const freshPages = (n, seed, like = null) => planBook({ ...planOpts, count: n, seed, images: 0, chapters: [], difficulty: "fija" })
      .map(({ chapter, ...p }) => ({ ...p, centerArt: null, ...(like ? { complexity: like.complexity, strokeScale: like.strokeScale } : {}) }));
    const classicFn = withSpecialPages(generateMandalaClassic);
    const generatorFn = (doc, o) => (o.design ? paintDesign(doc, o, o.design, true) : classicFn(doc, o));
    return { count, baseSeed, plan, autoPlan, edits, pins, overrides, makeOpts, optsFor, freshPages, ovKey, sourceLog, isClassic, comps, generatorFn,
      locked: (i) => pins.has(ovKey(i)) };
  };

  // ---------- Revisión de páginas ----------
  const reviewDialog = document.getElementById("reviewDialog");
  const reviewGrid = document.getElementById("reviewGrid");
  const reviewInfo = document.getElementById("bookReviewInfo");
  const COMP_NAMES = { centro: "Centrado", fondo: "Fondo decorado", constelacion: "Constelación", esquinas: "Esquinas", gigante: "Gigante", medio: "Medio mandala", figura: "Figura", anillos: "Anillos", medallon: "Medallón" };
  const STYLE_NAMES = { sashiko: "Sashiko", floral: "Floral", geometric: "Geométrico", islamico: "Islámico", azteca: "Azteca", yantra: "Yantra", celtico: "Céltico", boho: "Boho" };
  let reviewToken = 0;
  let reviewAbort = null; // detiene el control de calidad si se cierra la ventana

  const editSummary = (w, autoPlan) => {
    const { removed, added, moved } = editCounts(autoPlan, w.edits);
    const changed = [...w.overrides.keys()].filter(k => !w.auto.has(k)).length;
    return [removed && plural(removed, "quitada", "quitadas"), added && plural(added, "añadida", "añadidas"), changed && plural(changed, "cambiada", "cambiadas"),
      moved && "orden propio", w.pins.size && plural(w.pins.size, "fijada", "fijadas"), w.auto.size && `${w.auto.size} por el control de calidad`].filter(Boolean).join(" · ");
  };
  const recoverBtn = document.getElementById("bookRecover");
  const updateReviewInfo = () => {
    saveWorks();
    bookPreview?.schedule();
    const text = editSummary(work(), buildBook().autoPlan);
    if (reviewInfo) reviewInfo.textContent = text ? `✏️ Tu edición: ${text}. Se aplica al crear el libro.` : "";
    if (recoverBtn) recoverBtn.style.display = lostWork() ? "" : "none";
  };
  recoverBtn?.addEventListener("click", () => {
    const w = lostWork();
    if (!w) return;
    applyBookSettings({ ...collectBookSettings(), ...w.settings });
    refreshMuralUI();
    syncProfileUI();
    updateThemeActionUI();
    setBookSeed(w.seed);
    showToast("Edición recuperada, con los ajustes que tenía.", "success", "check-circle");
  });

  const pageSvg = (book, i) => drawOpts(book, book.makeOpts(i));
  const drawOpts = (book, o) => {
    const doc = createDoc({ preset: state.preset, seed: o.seed, marginMm: bookMargin(bookPageCount(bookLayoutOpts())) });
    book.generatorFn(doc, o);
    const sheet = renderDocToSvgString(doc); // con medidas en mm: la vista previa grande
    return { svg: sheet.replace(/width="[^"]+mm" height="[^"]+mm"/, ""), sheet, opts: o };
  };

  // ---------- Control de calidad por página ----------
  // La misma puntuación que la vista previa (commercialMetrics.js), medida sobre cada
  // página tal como irá al PDF. Sólo en páginas de mandala: el misterioso tiene celdas
  // pequeñas a propósito, la naturaleza lleva texto y las soluciones no se colorean.
  const reviewScores = new Map(); // índice → puntuación (o null si no se mide)
  const scorable = (o) => !o.special || o.special.type === "grow" || o.special.type === "mural";
  const scoreSvg = (svg, o) => commercialScore(measureSvg(svg), { strokeWidthMm: o.strokeWidthMm, minCellAreaMm2: o.minCellAreaMm2 });
  const scoreColor = (n) => (n >= 80 ? "var(--state-ok)" : n >= WEAK_SCORE ? "var(--state-warn)" : "var(--state-bad)");
  const reviewQualityEl = document.getElementById("reviewQuality");
  const reviewFixBtn = document.getElementById("reviewFixWeak");
  // Repetición: huella geométrica de cada página (variety.js), medida sobre el dibujo.
  // Las páginas especiales no se comparan (las etapas de un mandala que crece se parecen
  // a propósito).
  const reviewFps = new Map(); // índice → huella (o null)
  const fpOf = (svg, o) => (o.special ? null : pageFingerprint(svg, getCurrentDoc().page));
  const fpList = (n) => Array.from({ length: n }, (_, k) => reviewFps.get(k) || null);
  const twinPairs = (n) => similarPairs(fpList(n));
  const weakPages = () => [...reviewScores].filter(([, sc]) => sc != null && sc < WEAK_SCORE).map(([i]) => i);
  const updateQualitySummary = (book) => {
    if (!reviewQualityEl) return;
    const vals = [...reviewScores.values()].filter(v => v != null);
    if (!vals.length) { reviewQualityEl.textContent = ""; return; }
    const avg = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    // Las páginas de un grupo (etapas, hojas del mural) no se rehacen solas: cambiarían todas
    const weak = weakPages();
    const twins = twinPairs(book.count), twinFix = twinTargets(book, twins);
    const cards = [...reviewGrid.children];
    cards.forEach(c => { c.classList.remove("twin"); c.querySelector(".twin-note")?.remove(); });
    for (const { i, j, sim } of twins) for (const [a, b] of [[i, j], [j, i]]) {
      const c = cards[a];
      if (!c) continue;
      c.classList.add("twin");
      const meta = c.querySelector(".meta");
      if (meta && !meta.querySelector(".twin-note")) meta.append(Object.assign(document.createElement("div"), { className: "twin-note", textContent: `≈ se parece a la ${b + 1} (${Math.round(sim * 100)} %)` }));
    }
    reviewQualityEl.innerHTML = `Facilidad media <b style="color:${scoreColor(avg)}">${avg}</b>/100 · ` +
      (weak.length ? `<b style="color:var(--state-bad)">${plural(weak.length, "floja", "flojas")}</b>` : "ninguna floja") + " · " +
      (twins.length ? `<b style="color:var(--state-warn)">${plural(twins.length, "par parecido", "pares parecidos")}</b>` : "ninguna repetida") + (weak.length || twins.length ? "." : " ✅");
    // Un grupo (mandala que crece, mural) cuenta una vez; lo fijado no se rehace
    const todo = new Set([...weak.filter(k => !book.locked(k)).map(k => book.ovKey(k)), ...twinFix.map(k => book.ovKey(k))]).size;
    if (reviewFixBtn) { reviewFixBtn.disabled = !todo; reviewFixBtn.textContent = todo ? `Rehacer flojas y parecidas (${todo})` : "Nada que rehacer"; }
  };
  // De cada par gemelo se rehace la página posterior (si no es de un grupo; si lo es, la otra)
  const twinTargets = (book, twins) => curatorTwinTargets(twins, (k) => book.plan[k].special?.group == null && !book.locked(k));

  const pageLabel = (opts) => opts.special
    ? `✨ ${specialLabel(opts.special, opts.texts)}`
    : (opts.from === "favorito" ? "❤ Favorito · " : opts.from === "diseno" ? "Tu diseño · " : "") + `${COMP_NAMES[opts.figure ? "figura" : opts.figureRing ? "anillos" : opts.composition] || opts.composition || ""} · ${STYLE_NAMES[opts.styleMode] || opts.styleMode || ""}`;

  // ---------- Curaduría automática (bookCurator.js) ----------
  // Prueba hasta CURATE_TRIES diseños nuevos por página floja o gemela y se queda con el
  // mejor que no repita otra página. Los primeros intentos cambian el diseño; los últimos,
  // si hace falta, también el encuadre por uno más limpio de los permitidos.
  // measured: [{ score, fp }] por página (de la revisión o medidas aquí mismo).
  const curateOverrides = async (book0, measured, { onStep, signal = null } = {}) => {
    // Lo fijado a mano no se toca
    const pages = measured.map((m, i) => ({ ...m, fixable: book0.plan[i].special?.group == null && !book0.locked(i),
      // Secuencia que crece o mural: se rehace el grupo entero (misma semilla para todas sus páginas)
      group: book0.plan[i].special?.group ?? null, groupFixable: !book0.locked(i) }));
    return curateBook(pages, async (i, k) => {
      const key = book0.ovKey(i);
      const start = currentOverrides().get(key);
      const pg = book0.plan[i];
      const members = pg.special?.group != null ? book0.plan.map((_, j) => j).filter(j => book0.ovKey(j) === key) : null;
      const choice = {
        ...(start || {}),
        ...attemptChoice(k, {
          current: start?.composition || pg.composition, allowed: book0.comps, startBump: start?.bump || 0,
          // Sólo mandalas normales del motor clásico; un medio mandala cortaría a la figura
          canReframe: book0.isClassic && bookVaryEl.checked && !pg.special && !pg.centerArt && !pg.design,
        }),
      };
      currentOverrides().set(key, choice);
      try {
        const nb = buildBook();
        const measure = (j) => { const { svg, opts } = pageSvg(nb, j); return { i: j, score: scorable(opts) ? scoreSvg(svg, opts).score : null, fp: fpOf(svg, opts) }; };
        if (members) return { members: members.map(measure), choice };
        return { ...measure(i), choice };
      } finally {
        if (start) currentOverrides().set(key, start); else currentOverrides().delete(key);
        await new Promise(r => setTimeout(r, 0)); // la ventana sigue respondiendo
      }
    }, { tries: CURATE_TRIES, onStep, signal }).then(res => {
      const w = work();
      if (res.changes.size) { w.past.push(snapshot(w)); w.future = []; stamp(w); }
      for (const [i, choice] of res.changes) {
        const key = book0.ovKey(i);
        if (!w.overrides.has(key)) w.auto.add(key); // lo elegido a mano sigue contando como tuyo
        w.overrides.set(key, choice);
      }
      return res;
    });
  };

  // Firma del libro (sin los cambios por página): si no cambia, no hace falta volver a curarlo
  // Qué libro pasó ya el control de calidad. Se guarda con la edición: al recargar o abrir un proyecto,
  // las páginas que diste por buenas no se vuelven a retocar
  const digest = (t) => { let h = 0x811c9dc5; for (let i = 0; i < t.length; i++) h = Math.imul(h ^ t.charCodeAt(i), 0x01000193); return `${t.length}-${h >>> 0}`; };
  const isCurated = () => work().qc === digest(bookSignature(buildBook()));
  const markCurated = () => { const w = work(); w.qc = digest(bookSignature(buildBook())); if (!w.at) stamp(w); };
  const bookSignature = (book) => {
    const plain = Object.entries(buildOpts(state)).filter(([, v]) => v === null || typeof v !== "object");
    return JSON.stringify([state.preset, state.generatorType, book.plan, [...book.pins], [...book.overrides], plain, bookMargin(bookPageCount(bookLayoutOpts()))]);
  };
  const autoQualityEl = document.getElementById("bookAutoQuality");
  const autoQuality = () => autoQualityEl ? autoQualityEl.checked : true;

  // Nota y huella de cada página, recordadas mientras su dibujo no cambie: volver a abrir el editor
  // o crear el PDF tras un retoque no obliga a medir otra vez el libro entero
  const measures = new Map();
  const envKey = (book) => JSON.stringify([{ ...state, seed: 0 }, bookMargin(bookPageCount(bookLayoutOpts())), bookVaryEl.checked, thinOn(),
    bookThemeEl?.value, bookProductProfileEl?.value, bookProfileEl?.value, bookLanguageEl?.value, userFigures.map(m => [m.name, m.use])]);
  const pageKey = (book, i, env) => {
    const { uid, chapter, ...pg } = book.plan[i];
    // Las soluciones citan páginas y dibujos de los misteriosos
    const refs = pg.special?.type === "solutions" ? book.makeOpts(i).special.entries : 0;
    // Los textos editados sólo cambian las páginas especiales
    return JSON.stringify([env, pg, book.overrides.get(book.ovKey(i)) || 0, refs, pg.special ? pageTextEdits(bookTexts, bookLang()) : 0]);
  };
  const measureOf = (key, svg, opts) => {
    if (!measures.has(key)) {
      const { score = null, issues = [] } = scorable(opts) ? scoreSvg(svg, opts) : {};
      if (measures.size > 800) measures.clear();
      measures.set(key, { score, issues, fp: fpOf(svg, opts) });
    }
    return measures.get(key);
  };

  const fixWeakPages = async () => {
    await ensureThinFigures(chosenFigures());
    const book0 = buildBook();
    const measured = Array.from({ length: book0.count }, (_, i) => ({ score: reviewScores.get(i) ?? null, fp: reviewFps.get(i) || null }));
    if (reviewFixBtn) reviewFixBtn.loading = true;
    try {
      reviewAbort = new AbortController();
      const res = await curateOverrides(book0, measured, { signal: reviewAbort.signal });
      saveWorks();
      await syncEditor();
      markCurated();
      return res;
    } catch (err) {
      if (err.name !== "AbortError") throw err;
      return null;
    } finally {
      if (reviewFixBtn) reviewFixBtn.loading = false;
      updateReviewInfo();
      updateBookSummary();
    }
  };

  // Antes de crear el PDF sin pasar por la revisión: mide cada página y cura el libro.
  // Devuelve el resumen (o null si no hizo falta).
  const ensureCurated = async (onProgress, signal = null) => {
    await ensureThinFigures(chosenFigures());
    const book0 = buildBook();
    if (!autoQuality() || isCurated()) return null;
    const measured = [], env = envKey(book0);
    for (let i = 0; i < book0.count; i++) {
      if (signal?.aborted) {
        const err = new Error("Curaduría cancelada");
        err.name = "AbortError";
        throw err;
      }
      const key = pageKey(book0, i, env);
      if (measures.has(key)) { const { score, fp } = measures.get(key); measured.push({ score, fp }); continue; }
      const { svg, opts } = pageSvg(book0, i);
      const { score, fp } = measureOf(key, svg, opts);
      measured.push({ score, fp });
      onProgress?.(i + 1, book0.count, "Revisando calidad de páginas");
      await new Promise(r => setTimeout(r, 0));
    }
    const res = await curateOverrides(book0, measured, {
      onStep: (n, tot) => onProgress?.(n, tot, "Rehaciendo páginas flojas o repetidas"),
      signal,
    });
    markCurated();
    updateReviewInfo();
    updateBookSummary();
    return res;
  };

  // Todas las ediciones pasan por aquí: así se pueden deshacer
  const keyOfUid = (book, uid) => { const i = book.plan.findIndex(p => p.uid === uid); return i < 0 ? uid : book.ovKey(i); };
  const swapPages = (uids) => {
    const book = buildBook();
    return commitEdit((w) => {
      // Una página fijada no se cambia por accidente; las soluciones dependen de los misteriosos
      const keys = new Set(uids.map(u => keyOfUid(book, u)).filter(k => !w.pins.has(k) && book.plan.find(p => p.uid === k)?.special?.type !== "solutions"));
      if (!keys.size) return false;
      for (const k of keys) {
        const ov = w.overrides.get(k) || {};
        w.overrides.set(k, { ...ov, bump: (ov.bump || 0) + 1 });
        w.auto.delete(k); // a partir de aquí, la página es un cambio a mano
      }
    });
  };
  const dropPages = (uids) => {
    const book = buildBook();
    const next = removePages(book.autoPlan, work().edits, uids);
    if (!next) { showToast("El libro necesita al menos un dibujo.", "warning", "exclamation-triangle"); return false; }
    return commitEdit((w) => { w.edits = next; });
  };
  const bringBack = (uids) => { const book = buildBook(); return commitEdit((w) => { w.edits = restorePages(book.autoPlan, w.edits, uids); }); };
  const pinPages = (uids, on) => {
    const book = buildBook();
    return commitEdit((w) => { for (const u of uids) w.pins[on ? "add" : "delete"](keyOfUid(book, u)); });
  };
  // Pone una página elegida a mano en el sitio de otra, y la fija
  const replacePage = (uid, page) => commitEdit((w) => { w.overrides.set(uid, { page }); w.auto.delete(uid); w.pins.add(uid); });
  const insertPages = (pages, where) => {
    const book = buildBook();
    const res = addPages(book.autoPlan, work().edits, pages, where);
    commitEdit((w) => { w.edits = res.edits; res.uids.forEach(u => w.pins.add(u)); });
    return res.uids;
  };

  // ---------- Vista previa del libro (la hoja grande con la pestaña «Libro KDP» abierta) ----------
  const bookPosEl = document.getElementById("bookPos"), bookPosPdfEl = document.getElementById("bookPosPdf");
  const bookPageInfoEl = document.getElementById("bookPageInfo"), bookSwapBtn = document.getElementById("bookSwap");
  let bookPage = 0, bookDraw = 0, bookTimer = null, bookShow = null, bookUid = null; // bookUid: la página a la vista
  const bookPickBtn = document.getElementById("bookPick"), bookDropBtn = document.getElementById("bookDrop"), bookUndoBtn = document.getElementById("bookUndo");
  const inBook = () => document.body?.classList.contains("in-book") || false;
  const drawBookPage = async () => {
    const token = ++bookDraw;
    try {
      await ensureThinFigures(chosenFigures());
      if (token !== bookDraw || !inBook()) return;
      const book = buildBook();
      if (bookShow) {
        const at = book.plan.findIndex(p => p.special?.type === bookShow);
        if (at >= 0) bookPage = at;
        bookShow = null;
      }
      bookPage = Math.max(0, Math.min(book.count - 1, bookPage));
      const shown = book.plan[bookPage], pinned = book.locked(bookPage);
      bookUid = shown.uid;
      const { sheet, svg, opts } = pageSvg(book, bookPage);
      stage.innerHTML = sheet;
      const lo = bookLayoutOpts(), off = lo.colorTest ? 1 : 0;
      const pdf = bookLayout({ ...lo, mandalas: book.count + off }).findIndex(q => q.kind === "mandala" && q.index === bookPage + off) + 1;
      bookPosEl.textContent = `Dibujo ${bookPage + 1} de ${book.count}`;
      bookPosPdfEl.textContent = `página ${pdf} del PDF`;
      const sc = scorable(opts) ? scoreSvg(svg, opts).score : null;
      const weak = sc != null && sc < WEAK_SCORE;
      bookPageInfoEl.textContent = pageLabel(opts) + (sc == null ? "" : ` · facilidad ${sc}/100`) + (weak ? (autoQuality() && !pinned ? " · floja: se rehará al crear el libro" : " · floja") : "") + (pinned ? " · 📌 fijada" : "");
      bookPageInfoEl.style.color = weak ? "var(--state-bad)" : "";
      // La página de soluciones depende de los misteriosos: ni se cambia ni se quita por separado
      const special = opts.special, solutions = special?.type === "solutions";
      bookSwapBtn.disabled = solutions || pinned;
      bookSwapBtn.label = special?.group != null ? "Otro dibujo al azar para todo el grupo" : "Otro dibujo al azar";
      if (bookPickBtn) bookPickBtn.disabled = !!special;
      if (bookDropBtn) { bookDropBtn.disabled = solutions; bookDropBtn.label = special?.group != null ? "Quitar del libro todo el grupo" : "Quitar del libro esta página"; }
      if (bookUndoBtn) bookUndoBtn.disabled = !work().past.length;
    } catch (err) {
      console.error("Vista previa del libro:", err);
      bookPosEl.textContent = "No se pudo dibujar";
      bookPosPdfEl.textContent = "";
      stage.innerHTML = "";
    }
  };
  const turnPage = (d) => {
    const n = buildBook().count;
    bookPage = (Math.min(bookPage, n - 1) + d + n) % n;
    drawBookPage();
  };
  bookPreview = {
    active: inBook,
    turn: turnPage,
    schedule() { if (inBook()) { clearTimeout(bookTimer); bookTimer = setTimeout(drawBookPage, 120); } },
    undo: undoEdit,
    redo: redoEdit,
    show(type) { bookShow = type; this.schedule(); },
  };
  document.getElementById("bookPrev")?.addEventListener("click", () => turnPage(-1));
  document.getElementById("bookNext")?.addEventListener("click", () => turnPage(1));
  bookSwapBtn?.addEventListener("click", () => swapPages([bookUid]));
  bookDropBtn?.addEventListener("click", () => dropPages([bookUid]));
  bookUndoBtn?.addEventListener("click", undoEdit);
  bookPickBtn?.addEventListener("click", () => openPicker(bookUid));
  // Al tocar una página extra, la vista previa salta a ella
  for (const [el, type] of [[bookGrowthEl, "grow"], [bookMysteryEl, "mystery"], [bookNatureEl, "nature"], [bookMuralEl, "mural"]]) {
    el?.addEventListener("sl-change", () => bookPreview.show(type));
  }
  // ---------- Textos del libro ----------
  const textsDialog = setupBookTextsDialog({
    get: () => bookTexts,
    set: (edits) => { bookTexts = edits; saveBookSettings(); },
    lang: bookLang,
    onChange: () => { updateBookSummary(); if (reviewDialog?.open) syncEditor(); },
    hasChapter: (key) => buildBook().plan.some(p => p.special?.type === "chapter" && p.special.title === pageTexts("es").chapterTitles[key]),
    draw: (page, field) => {
      const type = field.special || page.special, { wMm, hMm } = getCurrentDoc().page;
      if (type) {
        // Página real del libro; en los capítulos, la del título que se está editando
        const book = buildBook(), of = book.plan.map((p, i) => ({ sp: p.special, i })).filter(({ sp }) => sp?.type === type && (type !== "mural" || sp.guide));
        const own = field.chapter && pageTexts("es").chapterTitles[field.chapter];
        const hit = of.find(({ sp }) => sp.title === own) || of[0];
        if (!hit) return null;
        const box = document.createElement("div");
        box.innerHTML = pageSvg(book, hit.i).sheet;
        return box.firstElementChild;
      }
      const pxPerMm = 150 / 25.4, canvas = document.createElement("canvas");
      canvas.width = Math.round(wMm * pxPerMm); canvas.height = Math.round(hMm * pxPerMm);
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      drawTextPage(ctx, page.id, { wMm, hMm, marginMm: bookMargin(bookPageCount(bookLayoutOpts())), pxPerMm }, {
        title: (bookTitleEl?.value || "").trim(), subtitle: (bookSubtitleEl?.value || "").trim(), author: (bookAuthorEl?.value || "").trim(),
        texts: resolveTexts(bookTexts, bookLang()) });
      return canvas;
    },
  });
  for (const id of ["btnEditTexts", "edTexts"]) document.getElementById(id)?.addEventListener("click", () => textsDialog.open());
  const SESSION_TAB = "mandala_tab";
  const panels = [...document.querySelectorAll(".panel")], navButtons = [...document.querySelectorAll("#mainNav button")];
  const btnPanel = document.getElementById("btnPanel"), PANEL_KEY = "mandala_panel_hidden";
  const setPanelHidden = (hidden) => {
    document.body?.classList.toggle("panel-hidden", hidden);
    if (btnPanel) btnPanel.label = hidden ? "Mostrar el panel" : "Ocultar el panel";
    try { localStorage.setItem(PANEL_KEY, hidden ? "1" : ""); } catch (_) {}
  };
  btnPanel?.addEventListener("click", () => setPanelHidden(!document.body.classList.contains("panel-hidden")));
  try { if (localStorage.getItem(PANEL_KEY)) setPanelHidden(true); } catch (_) {}
  enterTab = (name) => {
    panels.forEach(p => { p.hidden = p.dataset.panel !== name; });
    navButtons.forEach(b => { if (b.dataset.panel === name) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
    try { sessionStorage.setItem(SESSION_TAB, name); } catch (_) {}
    const was = inBook();
    document.body?.classList.toggle("in-book", name === "libro");
    // Cada pestaña empieza por arriba: se abría a la altura en que quedó la anterior
    const bar = document.getElementById("sidebar");
    if (bar) bar.scrollTop = 0;
    if (window.matchMedia?.("(max-width: 900px)").matches) {
      const top = document.querySelector("header").offsetHeight;
      if (window.scrollY > top) window.scrollTo(0, top);
    }
    if (was !== inBook()) render();
  };
  navButtons.forEach(b => b.addEventListener("click", () => { setPanelHidden(false); showTab(b.dataset.panel); }));
  document.getElementById("goToBook")?.addEventListener("click", () => { bookPage = 0; showTab("libro"); });
  document.getElementById("figuresToBook")?.addEventListener("click", () => {
    const at = buildBook().plan.findIndex(p => p.centerArt);
    if (at >= 0) bookPage = at;
    showTab("libro");
  });
  try {
    const tab = sessionStorage.getItem(SESSION_TAB);
    if (tab === "libro" || tab === "imagenes") showTab(tab);
  } catch (_) {}

  // Barajar: el mismo libro con otros dibujos. Se puede volver, con los cambios hechos a mano
  const shuffleBack = [];
  const shuffleBackBtn = document.getElementById("bookShuffleBack");
  const setBookSeed = (seed) => {
    state.seed = seed >>> 0;
    seedInputEl.value = String(state.seed);
    update();
    updateBookSummary();
    updateReviewInfo();
    if (shuffleBackBtn) shuffleBackBtn.style.display = shuffleBack.length ? "" : "none";
  };
  document.getElementById("bookShuffle")?.addEventListener("click", () => { shuffleBack.push(state.seed >>> 0); setBookSeed(randomSeed32()); });
  shuffleBackBtn?.addEventListener("click", () => { if (shuffleBack.length) setBookSeed(shuffleBack.pop()); });

  // ---------- Editor de páginas ----------
  const editorCards = new Map(); // uid → { el, key }
  const selected = new Set();
  let editorFilter = "todas";
  const ed = (id) => document.getElementById(id);
  const removedGrid = ed("removedGrid");
  const ICON = (act, name, label) => `<sl-icon-button data-act="${act}" name="${name}" label="${label}" title="${label}"></sl-icon-button>`;

  const makeCard = (uid, pg) => {
    const el = document.createElement("div");
    el.className = "review-card";
    el.dataset.uid = String(uid);
    const kind = pg.special?.type, group = pg.special?.group != null;
    if (kind === "solutions") {
      el.innerHTML = `<button type="button" class="thumb" data-act="open"><sl-spinner></sl-spinner></button><div class="meta"></div><p class="hint">Va siempre al final y se actualiza sola.</p>`;
      return el;
    }
    el.draggable = true;
    el.innerHTML = `<label class="pick"><input type="checkbox" data-act="select" aria-label="Seleccionar"></label>
      <button type="button" class="thumb" data-act="open"><sl-spinner></sl-spinner></button><div class="meta"></div>
      <div class="card-tools">${ICON("antes", "arrow-left", "Mover antes")}${ICON("luego", "arrow-right", "Mover después")}${ICON("fijar", "pin-angle", "Fijar: que nadie la cambie")}${ICON("drop", "trash", group ? "Quitar todo el grupo" : "Quitar del libro")}</div>
      <sl-button size="small" data-act="${kind ? "swap" : "choose"}">${group ? "Otro para el grupo" : kind ? "Otro al azar" : "Elegir otro"}</sl-button>`;
    return el;
  };

  // Lo que cambia sin volver a dibujar: número, selección y chincheta
  const labelCard = (c, book, i) => {
    const pinned = book.locked(i), uid = book.plan[i].uid, key = book.ovKey(i);
    c.el.classList.toggle("pinned", pinned);
    c.el.classList.toggle("changed", typeof uid === "string" || (book.overrides.has(key) && !work().auto.has(key)));
    c.el.classList.toggle("selected", selected.has(uid));
    const box = c.el.querySelector("input");
    if (box) { box.checked = selected.has(uid); box.setAttribute("aria-label", `Seleccionar la página ${i + 1}`); }
    c.el.querySelector(".thumb").setAttribute("aria-label", `Ver en grande la página ${i + 1}`);
    const pin = c.el.querySelector('[data-act="fijar"]');
    if (pin) { pin.name = pinned ? "pin-angle-fill" : "pin-angle"; pin.label = pin.title = pinned ? "Soltar: se podrá cambiar" : "Fijar: que nadie la cambie"; }
    const swap = c.el.querySelector('sl-button[data-act="swap"]');
    if (swap) swap.disabled = pinned;
  };

  const drawCard = (c, book, i, key) => {
    const { svg, opts } = pageSvg(book, i);
    c.el.querySelector(".thumb").innerHTML = svg;
    c.m = measureOf(key, svg, opts);
    c.label = pageLabel(opts);
    c.measured = scorable(opts);
    c.key = key;
  };

  const fillMeta = (c, i) => {
    const meta = c.el.querySelector(".meta"), sc = c.m?.score ?? null, weak = sc != null && sc < WEAK_SCORE;
    c.el.classList.toggle("weak", weak);
    meta.textContent = `${i + 1} · ${c.label || ""}`;
    meta.title = !c.measured ? "Página especial: la puntuación no se aplica." : c.m.issues.length ? `Puntuación ${sc}/100:\n• ${c.m.issues.join("\n• ")}` : `Puntuación ${sc}/100: sin defectos medidos.`;
    if (sc == null) return;
    const b = Object.assign(document.createElement("b"), { className: "score", textContent: ` · ${sc}` });
    b.style.color = scoreColor(sc);
    meta.append(b);
    if (!weak) return;
    meta.append(Object.assign(document.createElement("span"), { className: "state-tag", textContent: "Floja" }));
    // En el móvil no hay «title» al tocar: el motivo va a la vista
    if (c.m.issues.length) meta.append(Object.assign(document.createElement("div"), { className: "why", textContent: c.m.issues.slice(0, 2).join(" · ") }));
  };

  // Pone el editor al día: reutiliza las tarjetas y sólo dibuja las páginas que cambiaron.
  // Devuelve false si otra edición lo interrumpió.
  const syncEditor = async () => {
    const token = ++reviewToken;
    const book = buildBook(), env = envKey(book);
    const live = new Set(book.plan.map(p => p.uid));
    for (const u of [...selected]) if (!live.has(u)) selected.delete(u);
    for (const [u, c] of editorCards) if (!live.has(u)) { c.el.remove(); editorCards.delete(u); }
    book.plan.forEach((pg, i) => {
      let c = editorCards.get(pg.uid);
      if (!c) editorCards.set(pg.uid, c = { el: makeCard(pg.uid, pg), key: null });
      if (reviewGrid.children[i] !== c.el) reviewGrid.insertBefore(c.el, reviewGrid.children[i] || null);
      labelCard(c, book, i);
      if (c.key) fillMeta(c, i);
    });
    updateEditorBar(book);
    for (let i = 0; i < book.count; i++) {
      const c = editorCards.get(book.plan[i].uid), key = pageKey(book, i, env);
      if (c.key === key) continue;
      await new Promise(r => setTimeout(r, 0)); // miniaturas una a una: la ventana sigue respondiendo
      if (token !== reviewToken) return false;
      try { drawCard(c, book, i, key); fillMeta(c, i); } catch (err) { console.error("Miniatura", i, err); }
    }
    reviewScores.clear();
    reviewFps.clear();
    book.plan.forEach((pg, i) => { const m = editorCards.get(pg.uid).m; reviewScores.set(i, m?.score ?? null); reviewFps.set(i, m?.fp || null); });
    updateQualitySummary(book);
    updateEditorBar(book);
    return true;
  };

  const FILTERS = { todas: "Todas", flojas: "Flojas", parecidas: "Parecidas", cambiadas: "Tuyas", quitadas: "Quitadas" };
  const updateEditorBar = (book) => {
    const w = work(), out = removedUnits(book.autoPlan, book.edits), cards = [...reviewGrid.children];
    const n = { todas: book.count, flojas: cards.filter(c => c.classList.contains("weak")).length, parecidas: cards.filter(c => c.classList.contains("twin")).length,
      cambiadas: cards.filter(c => c.matches(".changed, .pinned")).length, quitadas: out.reduce((t, u) => t + u.uids.length, 0) };
    if (editorFilter !== "todas" && !n[editorFilter]) editorFilter = "todas";
    const box = ed("edFilters");
    if (box) {
      const focused = document.activeElement?.dataset?.filter;
      box.innerHTML = Object.entries(FILTERS).filter(([k]) => k === "todas" || n[k]).map(([k, t]) =>
        `<button type="button" class="recipe-pill" data-filter="${k}" aria-pressed="${k === editorFilter}">${t} ${n[k]}</button>`).join("");
      if (focused) box.querySelector(`[data-filter="${focused}"]`)?.focus();
    }
    reviewGrid.dataset.filter = editorFilter;
    if (removedGrid) {
      removedGrid.style.display = editorFilter === "quitadas" ? "" : "none";
      if (editorFilter === "quitadas") drawRemoved(book, out);
    }
    if (ed("edUndo")) ed("edUndo").disabled = !w.past.length;
    if (ed("edRedo")) ed("edRedo").disabled = !w.future.length;
    if (ed("edCount")) ed("edCount").textContent = `${plural(book.count, "dibujo", "dibujos")} · ${bookPageCount(bookLayoutOpts())} páginas en el PDF`;
    if (ed("edSelection")) ed("edSelection").style.display = selected.size ? "" : "none";
    if (ed("edSelCount")) ed("edSelCount").textContent = plural(selected.size, "seleccionada", "seleccionadas");
    if (ed("edMoveTo")) ed("edMoveTo").max = book.count;
  };

  const drawRemoved = (book, out) => {
    removedGrid.innerHTML = "";
    for (const u of out) {
      const pg = book.overrides.get(u.uids[0])?.page || book.autoPlan[u.uids[0]] || book.edits.added[u.uids[0]];
      const el = document.createElement("div");
      el.className = "review-card";
      const opts = book.optsFor(pg, book.overrides.get(u.group != null ? `g:${u.group}` : u.uids[0]));
      el.innerHTML = `<div class="thumb">${drawOpts(book, opts).svg}</div><div class="meta"></div><sl-button size="small" variant="primary">Devolver al libro</sl-button>`;
      el.querySelector(".meta").textContent = pageLabel(opts) + (u.uids.length > 1 ? ` · ${u.uids.length} páginas` : "");
      el.querySelector("sl-button").addEventListener("click", () => bringBack(u.uids));
      removedGrid.appendChild(el);
    }
  };

  const uidOf = (el) => { const v = el?.closest?.(".review-card")?.dataset.uid; return v == null ? null : /^\d+$/.test(v) ? Number(v) : v; };
  let lastPicked = null;
  const onCardClick = (e) => {
    const act = e.target.closest?.("[data-act]")?.dataset.act, uid = uidOf(e.target);
    if (!act || uid == null) return;
    const book = buildBook(), i = book.plan.findIndex(p => p.uid === uid);
    if (act === "open") { bookPage = i; reviewDialog.hide(); bookPreview.schedule(); }
    if (act === "select") {
      const on = !selected.has(uid);
      // Con Mayús se marca todo el tramo desde la última
      const from = e.shiftKey && lastPicked != null ? book.plan.findIndex(p => p.uid === lastPicked) : i;
      for (let k = Math.min(from < 0 ? i : from, i); k <= Math.max(from, i); k++) {
        if (book.plan[k].special?.type !== "solutions") selected[on ? "add" : "delete"](book.plan[k].uid);
      }
      lastPicked = uid;
      book.plan.forEach((pg, k) => labelCard(editorCards.get(pg.uid), book, k));
      updateEditorBar(book);
    }
    if (act === "antes" || act === "luego") commitEdit((w) => {
      const next = stepPage(book.autoPlan, w.edits, uid, act === "antes" ? -1 : 1);
      if (next === w.edits) return false;
      w.edits = next;
    });
    if (act === "fijar") pinPages([uid], !book.locked(i));
    if (act === "drop") dropPages([uid]);
    if (act === "swap") swapPages([uid]);
    if (act === "choose") openPicker(uid);
  };

  const moveSelection = (uids, pos) => {
    const book = buildBook();
    return commitEdit((w) => { w.edits = movePages(book.autoPlan, w.edits, uids, pos); });
  };

  const openReview = async () => {
    editorFilter = "todas";
    selected.clear();
    await ensureThinFigures(chosenFigures());
    if (reviewQualityEl) reviewQualityEl.textContent = "Midiendo la calidad de cada página…";
    if (reviewFixBtn) reviewFixBtn.disabled = true;
    reviewDialog.show();
    // Control de calidad automático: rehace solo las flojas y gemelas (una vez por libro)
    if (!(await syncEditor()) || !autoQuality() || isCurated()) return;
    const token = reviewToken;
    if (reviewQualityEl) reviewQualityEl.innerHTML += " ⏳ Rehaciendo las flojas y parecidas…";
    const res = await fixWeakPages();
    if (token === reviewToken || !res?.changes.size || !reviewQualityEl) return;
    reviewQualityEl.innerHTML += ` ✨ ${plural(res.changes.size, "página rehecha", "páginas rehechas")} por el control de calidad.`;
  };

  // ---------- Selector: elegir un reemplazo o añadir páginas ----------
  const pickDialog = ed("pickDialog"), pickNew = ed("pickNew"), pickMine = ed("pickMine");
  const PICK_COUNT = 8;
  let pickUid = null, pickToken = 0; // pickUid null: se añaden páginas
  const picks = new Map(); // tarjeta → página
  const designPage = (design, from, figure = null) => ({ seed: design.seed, styleMode: design.styleMode, composition: design.composition, frameStyle: design.frameStyle,
    petals: design.petals, complexity: Math.min(320, design.complexity), strokeScale: 1, centerArt: null, design, from, ...(figure ? { figure } : {}) });
  const updatePickBar = () => {
    const btn = ed("pickConfirm");
    if (btn) { btn.disabled = !picks.size; btn.textContent = picks.size ? `Añadir ${plural(picks.size, "página", "páginas")}` : "Añadir"; }
  };
  const pickCard = (box, book, page) => {
    const opts = book.optsFor(page), { svg } = drawOpts(book, opts);
    const { score } = scoreSvg(svg, opts);
    const el = Object.assign(document.createElement("button"), { type: "button", className: "pick-card" });
    el.innerHTML = `<span class="thumb">${svg}</span><span class="meta">${escapeXml(pageLabel(opts))} · <b style="color:${scoreColor(score)}">${score}</b></span>`;
    el.setAttribute("aria-pressed", "false");
    el.addEventListener("click", () => {
      if (pickUid != null) { replacePage(pickUid, page); pickDialog.hide(); return; }
      if (picks.has(el)) picks.delete(el); else picks.set(el, page);
      el.setAttribute("aria-pressed", String(picks.has(el)));
      updatePickBar();
    });
    box.appendChild(el);
  };
  const morePicks = async () => {
    const token = pickToken;
    // Las ya marcadas se quedan; el resto se renueva
    [...pickNew.children].forEach(el => { if (!picks.has(el)) el.remove(); });
    const book = buildBook();
    const like = pickUid != null ? book.plan.find(p => p.uid === pickUid) : book.plan.filter(p => !p.special).at(Math.floor(book.plan.filter(p => !p.special).length / 2));
    for (const page of book.freshPages(PICK_COUNT, randomSeed32() >>> 0, like)) {
      await new Promise(r => setTimeout(r, 0));
      if (token !== pickToken) return;
      pickCard(pickNew, book, page);
    }
  };
  const openPicker = async (uid = null) => {
    if (!pickDialog) return;
    const token = ++pickToken;
    pickUid = uid;
    picks.clear();
    pickNew.innerHTML = "";
    pickMine.innerHTML = "";
    const book = buildBook(), i = uid == null ? -1 : book.plan.findIndex(p => p.uid === uid);
    pickDialog.label = uid == null ? "Añadir páginas al libro" : `Elegir otro dibujo para la página ${i + 1}`;
    ed("pickHelp").textContent = uid == null ? "Marca todas las que quieras. El número es la facilidad para colorear." : "Toca el que quieras: sustituye a la página y queda fijado. El número es la facilidad para colorear.";
    ed("pickFooter").style.display = uid == null ? "" : "none";
    updatePickBar();
    pickDialog.show();
    await morePicks();
    if (token !== pickToken) return;
    // Lo tuyo: el diseño de la pestaña «Diseñar» y los favoritos
    const active = userFigures[activeFigure], used = active && !["ninguno", "extra", undefined].includes(active.use) && state.generatorType === "classic";
    const mine = [designPage(cleanDesign(JSON.parse(JSON.stringify(state))), "diseno", used ? { name: active.name, use: active.use } : null)];
    try { for (const f of (await getFavorites()).slice(0, 24)) mine.push(designPage(cleanDesign(f.state), "favorito")); } catch (e) { console.warn("Favoritos no disponibles:", e); }
    for (const page of mine) {
      await new Promise(r => setTimeout(r, 0));
      if (token !== pickToken) return;
      try { pickCard(pickMine, book, page); } catch (err) { console.error("Diseño no disponible para el libro:", err); }
    }
  };
  ed("pickMore")?.addEventListener("click", morePicks);
  ed("pickConfirm")?.addEventListener("click", () => {
    const uids = insertPages([...picks.values()], ed("pickWhere")?.value || "repartidas");
    pickDialog.hide();
    showToast(`${plural(uids.length, "página añadida", "páginas añadidas")} al libro.`, "success", "check-circle");
    const at = buildBook().plan.findIndex(p => p.uid === uids[0]);
    bookPage = at;
    if (reviewDialog.open) editorCards.get(uids[0])?.el.scrollIntoView?.({ block: "center" });
  });
  pickDialog?.addEventListener("sl-after-hide", (e) => { if (e.target === pickDialog) { pickToken++; pickNew.innerHTML = ""; pickMine.innerHTML = ""; } });

  const reviewBtn = document.getElementById("reviewBook");
  if (reviewBtn && reviewDialog) {
    reviewBtn.addEventListener("click", openReview);
    reviewGrid.addEventListener("click", onCardClick);
    ed("edFilters")?.addEventListener("click", (e) => {
      const f = e.target.closest?.("[data-filter]")?.dataset.filter;
      if (f) { editorFilter = f; updateEditorBar(buildBook()); }
    });
    ed("edUndo")?.addEventListener("click", undoEdit);
    ed("edRedo")?.addEventListener("click", redoEdit);
    ed("edAdd")?.addEventListener("click", () => openPicker());
    ed("edDrop")?.addEventListener("click", () => { if (dropPages([...selected])) selected.clear(); });
    ed("edSwap")?.addEventListener("click", () => { if (!swapPages([...selected])) showToast("Las seleccionadas están fijadas. Suéltalas para cambiarlas.", "neutral", "info-circle"); });
    ed("edPin")?.addEventListener("click", () => { const w = work(), book = buildBook(); pinPages([...selected], ![...selected].every(u => w.pins.has(keyOfUid(book, u)))); });
    ed("edClear")?.addEventListener("click", () => { selected.clear(); syncEditor(); });
    const moveTo = () => {
      const pos = parseInt(ed("edMoveTo")?.value, 10);
      if (!(pos >= 1)) return;
      // «Llevar a la 5»: la primera de las elegidas acaba siendo la 5
      const rest = buildBook().plan.map(p => p.uid).filter(u => !selected.has(u));
      const before = rest[pos - 1], order = buildBook().plan.map(p => p.uid);
      moveSelection([...selected], before === undefined ? order.length : order.indexOf(before));
    };
    ed("edMove")?.addEventListener("click", moveTo);
    ed("edMoveTo")?.addEventListener("keydown", (e) => { if (e.key === "Enter") moveTo(); });
    // Arrastrar una tarjeta (o la selección) hasta su nuevo sitio
    let dragging = null;
    const clearDrop = () => reviewGrid.querySelectorAll?.(".drop-here").forEach(c => c.classList.remove("drop-here"));
    reviewGrid.addEventListener("dragstart", (e) => {
      const uid = uidOf(e.target);
      if (uid == null) return;
      dragging = selected.has(uid) ? [...selected] : [uid];
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", String(uid));
    });
    reviewGrid.addEventListener("dragover", (e) => {
      const card = e.target.closest?.(".review-card");
      if (!dragging || !card) return;
      e.preventDefault();
      if (!card.classList.contains("drop-here")) { clearDrop(); card.classList.add("drop-here"); }
    });
    reviewGrid.addEventListener("drop", (e) => {
      const uid = uidOf(e.target);
      clearDrop();
      if (!dragging || uid == null) return;
      e.preventDefault();
      const moving = dragging;
      dragging = null;
      if (!moving.includes(uid)) moveSelection(moving, buildBook().plan.findIndex(p => p.uid === uid));
    });
    reviewGrid.addEventListener("dragend", () => { dragging = null; clearDrop(); });
    ed("bookAdd")?.addEventListener("click", () => openPicker());
    ed("reviewClose")?.addEventListener("click", () => reviewDialog.hide());
    ed("reviewReset")?.addEventListener("click", () => {
      if (commitEdit((w) => {
        if (!w.overrides.size && !hasManual(w)) return false;
        Object.assign(w, { overrides: new Map(), auto: new Set(), pins: new Set(), edits: emptyEdits() });
      })) showToast("El libro vuelve a ser el automático. «Deshacer» recupera tu edición.", "neutral", "arrow-counterclockwise", 5000);
    });
    ed("reviewCreate")?.addEventListener("click", () => { reviewDialog.hide(); downloadBook(); });
    reviewFixBtn?.addEventListener("click", () => fixWeakPages());
    reviewDialog.addEventListener("sl-after-hide", (e) => { if (e.target === reviewDialog) { reviewToken++; reviewAbort?.abort(); } });
  }
  // Cambiar el número de páginas o las composiciones permitidas rehace el plan
  const syncProfileUI = () => {
    const rent = bestSeller();
    const box = document.getElementById("bookCompBox");
    if (box) box.classList.toggle("hidden-by-profile", rent);
    const info = document.getElementById("bookProfileInfo");
    if (info) info.textContent = rent
      ? (/8_5x8_5/.test(state.preset)
          ? "Cuadrado 8.5×8.5: sobre todo mandalas grandes centrados a página completa; pocos fondos decorados; sin medios mandalas. 12–24 pétalos, floral y geométrico primero."
          : "Mandalas grandes centrados como base, con algunas páginas decoradas para variar; sin medios mandalas. 12–24 pétalos, floral y geométrico primero.")
      : "";
  };
  bookProfileEl?.addEventListener("sl-change", () => { updateReviewInfo(); syncProfileUI(); });
  presetEl.addEventListener("sl-change", syncProfileUI);
  syncProfileUI();
  document.querySelectorAll(".bookComp").forEach(b => b.addEventListener("sl-change", () => { updateReviewInfo(); }));
  bookVaryEl?.addEventListener("sl-change", () => { updateReviewInfo(); updateGeneratorUI(); });
  bookChaptersEl?.addEventListener("sl-change", () => { updateReviewInfo(); updateBookSummary(); });
  bookDifficultyEl?.addEventListener("sl-change", () => { updateReviewInfo(); });
  [bookGrowthEl, bookMysteryEl, bookMysteryThemeEl, bookMysteryVolumeEl, bookNatureEl, bookMuralEl, bookMuralColsEl, bookMuralRowsEl].forEach(el => el?.addEventListener("sl-change", () => {
    refreshMuralUI(); updateReviewInfo(); updateBookSummary();
  }));
  [bookMuralColsEl, bookMuralRowsEl].forEach(el => el?.addEventListener("sl-input", () => { refreshMuralUI(); updateBookSummary(); }));
  refreshMuralUI();
  bookMysteryEl?.addEventListener("sl-input", updateBookSummary);

  const downloadBook = async () => {
    await themeQueue; // un tema recién elegido termina de cargar antes de crear el libro
    const layoutOpts = bookLayoutOpts();
    const total = bookPageCount(layoutOpts);
    if (total < 24) {
      const ok = await showConfirm(`El libro tendría ${total} páginas y KDP exige un mínimo de 24. ¿Crear de todos modos?`, {
        title: "Aviso de KDP (páginas mínimas)",
        confirmLabel: "Crear de todos modos",
        variant: "warning"
      });
      if (!ok) return;
    }
    const marginMm = bookMargin(total);

    bookBtn.loading = true;
    bookBtn.disabled = true;
    activeExportAbortController = new AbortController();
    const signal = activeExportAbortController.signal;
    if (btnCancelProgress) {
      btnCancelProgress.disabled = false;
      btnCancelProgress.style.display = "inline-block";
    }
    if (progressDialog) {
      if (progressBar) progressBar.value = 0;
      if (progressStatus) progressStatus.textContent = "Creando libro...";
      progressDialog.show();
    }
    const progress = (done, tot, label) => {
      if (progressBar && progressStatus) {
        const percent = Math.round((done / tot) * 100);
        progressBar.value = percent;
        progressStatus.textContent = `Página ${done}/${tot}: ${label} (${percent}%)`;
      }
    };
    let curated = null;
    try {
      // Control de calidad automático: las páginas flojas o repetidas se rehacen antes
      // de dibujar el PDF (si ya se hizo en la revisión, no se repite)
      curated = await ensureCurated(progress, signal);
      const { count, baseSeed, plan, edits, makeOpts, sourceLog, generatorFn } = buildBook();
      const filename = `libro_${state.preset}_${edits.list ? plan.filter(p => !p.special).length : bookCount()}mandalas_semilla${baseSeed}.pdf`;
      await downloadBookPdf(filename, generatorFn, count, {
        preset: state.preset,
        genOpts: makeOpts,
        title: (bookTitleEl.value || "").trim(), // vacío: título de serie en el idioma del libro
        subtitle: (bookSubtitleEl?.value || "").trim(),
        author: (bookAuthorEl?.value || "").trim(),
        ...layoutOpts,
        pageNumbers: bookPageNumbersEl.checked,
        blackBack: backMode() === "negro",
        marginMm,
        dpi: parseInt(bookDpiEl?.value, 10) || 300,
        language: bookLang(),
        texts: bookTexts,
        onProgress: progress,
        signal,
      });
      const aiNames = new Set(userFigures.filter(isAiImage).map(m => m.name));
      const aiPages = userFigures.some(m => m.use === "extra" && isAiImage(m))
        ? sourceLog.filter(Boolean).length
        : sourceLog.filter(r => r && aiNames.has(r.image)).length;
      if (aiPages) showToast(`🤖 ${plural(aiPages, "página lleva", "páginas llevan")} imágenes hechas con IA. ${AI_NOTICE}.`, "warning", "exclamation-triangle", 20000);
      // Registro de fuentes (CSV) junto al PDF, si el libro lleva imágenes del usuario
      if (sourceLog.some(r => r && r.source)) { // sólo si alguna imagen trae fuente anotada
        const layout = bookLayout({ ...layoutOpts, mandalas: count + (layoutOpts.colorTest ? 1 : 0) });
        const off = layoutOpts.colorTest ? 1 : 0;
        const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
        const rows = [["pagina_pdf", "mandala", "composicion_o_uso", "estilo", "imagen_origen", "fuente", "hecha_con_ia"].join(",")];
        sourceLog.forEach((r, i) => {
          if (!r) return;
          const page = layout.findIndex(p => p.kind === "mandala" && p.index === i + off) + 1;
          rows.push([page, r.mandala, q(r.composition), q(r.style), q(r.image), q(r.source), aiNames.has(r.image) ? "sí" : ""].join(","));
        });
        downloadTextFile(filename.replace(/\.pdf$/, "_registro_fuentes.csv"), rows.join("\n"));
      }
      const qa = curated?.after;
      const qaMsg = qa?.mean != null
        ? ` Control de calidad: ${plural(curated.changes.size, "página rehecha", "páginas rehechas")}; media ${Math.round(qa.mean)}/100` +
          (qa.weak.length ? `, ${qa.weak.length === 1 ? "1 aún floja: revísala" : `${qa.weak.length} aún flojas: revísalas`} en «Editar páginas».` : ", ninguna floja.") +
          (qa.twins.length ? ` ${plural(qa.twins.length, "par", "pares")} de páginas aún parecidas.` : "")
        : "";
      // El resumen de calidad se muestra siempre: «listo» sólo si no quedan páginas flojas ni gemelas
      const pending = (qa?.weak?.length || 0) + (qa?.twins?.length || 0);
      if (pending) {
        showToast(`⚠️ Libro creado (${total} páginas), pero revisa antes de publicar.${qaMsg}`, "warning", "exclamation-triangle", 12000);
      } else if (total < 24) {
        showToast(`Libro creado (${total} páginas). KDP exige al menos 24 páginas: añade mandalas antes de publicar.${qaMsg}`, "warning", "exclamation-triangle", 10000);
      } else if (qa) {
        showToast(`✅ Libro creado (${total} páginas). Listo para KDP.${qaMsg}`, "success", "check-circle", 6000);
      } else {
        // Sin control de calidad en esta descarga (desactivado o ya hecho en la revisión)
        showToast(`✅ Libro creado (${total} páginas).`, "success", "check-circle", 6000);
      }
    } catch (error) {
      if (error.name === "AbortError") {
        showToast("Generación de libro cancelada.", "neutral", "slash-circle");
      } else {
        console.error("Book PDF error:", error);
        showToast("Error al crear el libro: " + (error.message || "Intenta de nuevo"), "danger", "x-circle");
      }
    } finally {
      activeExportAbortController = null;
      bookBtn.loading = false;
      bookBtn.disabled = false;
      if (progressDialog) setTimeout(() => progressDialog.hide(), 400);
    }
  };

  if (bookBtn) {
    bookBtn.addEventListener("click", downloadBook);
    document.addEventListener("figures-changed", updateBookSummary);
    [bookPagesEl, bookBackEl, bookTitlePageEl, bookCopyrightEl, bookBelongsPageEl, bookWelcomePageEl, bookReviewPageEl, bookColorTestEl, presetEl, bookDpiEl, bookLanguageEl, bookPaperEl, bookProductProfileEl, bookThemeEl, coloringPresetEl, strokeWidthEl, generatorTypeEl].forEach(el =>
      el && el.addEventListener("sl-change", updateBookSummary));
    if (bookThemeEl) {
      bookThemeEl.addEventListener("sl-change", updateThemeActionUI);
    }
    [bookFigureShareEl, bookMixUsesEl].forEach(el => el && el.addEventListener("sl-change", () => { updateBookSummary(); saveBookSettings(); }));
    [bookTitleEl, bookSubtitleEl, bookAuthorEl].forEach(el =>
      el && el.addEventListener("sl-input", saveBookSettings));
    // Cualquier otro cambio en la pestaña del libro también se guarda
    document.querySelector('.panel[data-panel="libro"]')?.addEventListener("sl-change", saveBookSettings);
    // Estilos, marcos y afinado cambian el plan: los cambios hechos a mano en la revisión ya no valen
    document.querySelectorAll(".bookStyle, .bookFrame").forEach(b => b.addEventListener("sl-change", () => {
      updateReviewInfo(); updateBookSummary();
    }));
    bookFigureThinEl?.addEventListener("sl-change", () => { renderFigureList(); updateImmediate(); updateBookSummary(); });
    restoreBookSettings();
    syncProfileUI();
    updateThemeActionUI();
    bookPagesEl.addEventListener("sl-input", updateBookSummary);
    [bookTitleEl, bookSubtitleEl, bookAuthorEl].forEach(el => el?.addEventListener("sl-input", updateBookSummary));
    updateBookSummary();
  }

  if (shareBtn) {
    shareBtn.addEventListener("click", shareBtnHandler);
  }

  // ===== GESTIÓN DE PROYECTOS DE LIBRO (IndexedDB) =====
  const currentProjectNameEl = document.getElementById("currentProjectName");
  const btnSaveProject = document.getElementById("btnSaveProject");
  const btnOpenProjects = document.getElementById("btnOpenProjects");
  const btnExportProject = document.getElementById("btnExportProject");
  const btnImportProject = document.getElementById("btnImportProject");
  const projectFileInput = document.getElementById("projectFileInput");
  const projectsDialog = document.getElementById("projectsDialog");
  const btnCloseProjectsDialog = document.getElementById("btnCloseProjectsDialog");
  const newProjectNameInput = document.getElementById("newProjectNameInput");
  const btnCreateNewProject = document.getElementById("btnCreateNewProject");
  const projectsListContainer = document.getElementById("projectsListContainer");

  // Proyecto abierto en esta pestaña: sobrevive a una recarga. Sin esto, recargar un libro sin
  // ilustraciones lo dejaba en «Sin guardar» y el siguiente «Guardar» creaba un duplicado.
  const SESSION_PROJECT = "mandala_current_project";
  const setCurrentProject = (id, name) => {
    currentProjectId = id || null;
    currentProjectName = name || "Sin guardar";
    if (currentProjectNameEl) currentProjectNameEl.textContent = currentProjectName;
    try { sessionStorage.setItem(SESSION_PROJECT, JSON.stringify({ id: currentProjectId, name: currentProjectName })); } catch (_) {}
  };
  try {
    const open = JSON.parse(sessionStorage.getItem(SESSION_PROJECT) || "null");
    if (open?.id) setCurrentProject(open.id, open.name);
  } catch (_) {}

  function getProjectPayload() {
    const figuresData = userFigures.map(m => ({
      name: m.name,
      use: m.use,
      pkg: m.pkg,
      source: m.source,
      ai: isAiImage(m),
      rightsConfirmed: m.rightsConfirmed,
      theme: m.fig?.theme || "",
      w: m.fig?.w || 0,
      h: m.fig?.h || 0,
      srcLong: m.fig?.srcLong || 0,
      href: m.fig?.href || "",
      stampHref: m.fig?.stampHref || "",
      stampV: m.fig?.stampV,
      thinHref: m.fig?.thinHref,
      thinV: m.fig?.thinV,
      noPage: m.fig?.noPage,
      noSmall: m.fig?.noSmall,
      fullPage: m.fig?.fullPage,
      reviewed: m.fig?.reviewed,
      cls: m.fig?.cls ? encodeCls(m.fig.cls) : ""
    }));

    return {
      grammarVersion: STYLE_GRAMMAR_VERSION,
      id: currentProjectId,
      name: currentProjectName,
      state: JSON.parse(JSON.stringify(state)),
      bookSettings: collectBookSettings(),
      userFigures: figuresData,
      activeFigure,
      bookOverrides: [...work().overrides], // lo leen las versiones anteriores
      bookEdits: { ...packEdits(work()), qc: work().qc },
    };
  }

  let autoSaveTimer = null;
  function triggerAutoSave() {
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(async () => {
      try {
        await autoSaveProject(getProjectPayload());
      } catch (e) {
        console.warn("Autosave notice:", e);
      }
    }, 1000);
  }

  async function applyProjectPayload(data, projName = null) {
    if (!data) return;
    // Proyecto guardado antes de un cambio en el dibujo de los estilos: se avisa, sin bloquear
    if (stylesChangedSince(data, STYLE_GRAMMAR_VERSION) && (data.state || data.bookSettings)) {
      showToast("Los estilos se han renovado desde que guardaste este proyecto: sus páginas se han redibujado. Revísalas antes de crear el libro.", "warning", "exclamation-triangle", 12000);
    }
    if (data.state) {
      sanitizeState(Object.assign(state, data.state));
      bindUI();
    }
    if (data.bookSettings) {
      applyBookSettings({ texts: {}, ...data.bookSettings }); // un proyecto sin textos propios usa los de serie
      saveBookSettings();
    }
    if (Array.isArray(data.userFigures)) {
      userFigures.length = 0;
      for (const f of data.userFigures) {
        let cls = null;
        if (f.cls && f.w && f.h) {
          try { cls = decodeCls(f.cls, f.w * f.h); } catch(e){}
        }
        const fig = {
          href: f.href,
          stampHref: f.stampHref || f.href,
          stampV: f.stampV,
          thinHref: f.thinHref,
          thinV: f.thinV,
          noPage: f.noPage,
          noSmall: f.noSmall,
          fullPage: f.fullPage,
          reviewed: f.reviewed,
          cls: cls || new Uint8Array((f.w || 100) * (f.h || 100)),
          w: f.w || 100,
          h: f.h || 100,
          srcLong: f.srcLong,
          theme: f.theme || ""
        };
        userFigures.push({
          name: f.name,
          ai: f.ai,
          img: null,
          use: f.use || "ninguno",
          // Los proyectos guardados antes de llevar «pkg» se reconocen por la fuente y el tema de la biblioteca
          pkg: f.pkg,
          fromLibrary: !!f.pkg || (!!f.theme && /^(Mandala Studio|Gemini \(|Dibujos de lámina|Composición propia)/.test(f.source || "")),
          source: f.source || "",
          rightsConfirmed: f.rightsConfirmed ?? true,
          // Un sello guardado con el algoritmo antiguo se rehace (sólo si cls se leyó bien)
          fig: cls ? await withStamp(fig) : fig
        });
      }
      activeFigure = userFigures.length > 0 ? (typeof data.activeFigure === "number" ? data.activeFigure : 0) : -1;
      useFigures();
    }
    if (data.bookEdits || Array.isArray(data.bookOverrides)) {
      const w = work();
      Object.assign(w, unpackEdits(data.bookEdits || { overrides: data.bookOverrides }, cleanDesign), { past: [], future: [], qc: data.bookEdits?.qc });
      stamp(w);
      updateReviewInfo();
    }
    setCurrentProject(data.id, projName || data.name || data.bookSettings?.title);
    updateThemeActionUI();
    updateImmediate();
    updateBookSummary();
  }

  async function renderProjectsList() {
    if (!projectsListContainer) return;
    projectsListContainer.innerHTML = "<div style='text-align:center; padding:12px; color:var(--m3-on-surface-variant);'>Cargando proyectos...</div>";
    try {
      const list = await listProjects();
      if (!list.length) {
        projectsListContainer.innerHTML = "<div style='text-align:center; padding:16px; color:var(--m3-on-surface-variant); font-size:0.8rem;'>No hay proyectos guardados todavía. Usa el botón de arriba para guardar el libro actual.</div>";
        return;
      }
      projectsListContainer.innerHTML = "";
      for (const item of list) {
        const p = item.project || {};
        const bs = p.bookSettings || {};
        const card = document.createElement("div");
        card.style.cssText = "display:flex; justify-content:space-between; align-items:center; padding:8px 10px; border:1px solid var(--m3-outline); border-radius:8px; background:var(--m3-surface);";
        const dateStr = new Date(item.updatedAt || Date.now()).toLocaleDateString();
        card.innerHTML = `
          <div style="flex:1; min-width:0; margin-right:8px;">
            <div style="font-weight:600; font-size:0.82rem; text-overflow:ellipsis; overflow:hidden; white-space:nowrap;">${escapeXml(item.name || "Sin título")}</div>
            <div style="font-size:0.7rem; color:var(--m3-on-surface-variant);">${escapeXml(bs.pages || 50)} mandalas · ${escapeXml(BOOK_THEMES[bs.theme]?.name || "Sin tema")} · ${dateStr}</div>
          </div>
          <div style="display:flex; gap:4px;">
            <sl-button size="small" variant="primary" class="btn-load-proj" data-id="${escapeXml(item.id)}">Abrir</sl-button>
            <sl-icon-button name="files" label="Duplicar" class="btn-dup-proj" data-id="${escapeXml(item.id)}"></sl-icon-button>
            <sl-icon-button name="trash" label="Eliminar" class="btn-del-proj" data-id="${escapeXml(item.id)}" style="color:var(--sl-color-danger-600);"></sl-icon-button>
          </div>
        `;
        projectsListContainer.appendChild(card);
      }

      // Event delegation inside container
      projectsListContainer.querySelectorAll(".btn-load-proj").forEach(b => {
        b.addEventListener("click", async () => {
          const id = b.dataset.id;
          const p = await loadProject(id);
          if (p) {
            await applyProjectPayload(p, p.name);
            projectsDialog.hide();
            showToast(`✓ Proyecto «${p.name}» cargado`, "success", "folder2-open");
          }
        });
      });

      projectsListContainer.querySelectorAll(".btn-dup-proj").forEach(b => {
        b.addEventListener("click", async () => {
          const id = b.dataset.id;
          await duplicateProject(id);
          await renderProjectsList();
          showToast("✓ Proyecto duplicado", "success", "files");
        });
      });

      projectsListContainer.querySelectorAll(".btn-del-proj").forEach(b => {
        b.addEventListener("click", async () => {
          const id = b.dataset.id;
          const ok = await showConfirm("¿Eliminar este proyecto guardado?", {
            title: "Eliminar proyecto",
            confirmLabel: "Eliminar",
            variant: "danger"
          });
          if (ok) {
            await deleteProject(id);
            if (id === currentProjectId) setCurrentProject(null); // ya no existe: el próximo guardado será nuevo
            await renderProjectsList();
            showToast("Proyecto eliminado", "neutral", "trash");
          }
        });
      });
    } catch (err) {
      console.error("Error al listar proyectos:", err);
      projectsListContainer.innerHTML = "<div style='color:var(--sl-color-danger-600);'>Error al cargar proyectos.</div>";
    }
  }

  if (btnSaveProject) {
    btnSaveProject.addEventListener("click", async () => {
      const explicitTitle = (bookTitleEl?.value || "").trim();
      const hasNamedSession = currentProjectId && currentProjectName && currentProjectName !== "Sin guardar";
      if (!hasNamedSession && !explicitTitle && projectsDialog && newProjectNameInput) {
        newProjectNameInput.value = "Mi Libro de Mandalas";
        renderProjectsList();
        projectsDialog.show();
        setTimeout(() => newProjectNameInput.focus?.(), 100);
        return;
      }
      const nameToSave = (hasNamedSession ? currentProjectName : explicitTitle) || "Mi Libro de Mandalas";
      try {
        const entry = await saveNamedProject(nameToSave, getProjectPayload(), currentProjectId);
        setCurrentProject(entry.id, entry.name);
        showToast(`✓ Proyecto «${entry.name}» guardado con éxito`, "success", "check-circle");
      } catch (e) {
        showToast("Error al guardar: " + e.message, "danger", "exclamation-triangle");
      }
    });
  }

  if (btnOpenProjects && projectsDialog) {
    btnOpenProjects.addEventListener("click", () => {
      renderProjectsList();
      projectsDialog.show();
    });
  }

  if (btnCloseProjectsDialog && projectsDialog) {
    btnCloseProjectsDialog.addEventListener("click", () => projectsDialog.hide());
  }

  if (btnCreateNewProject && newProjectNameInput) {
    newProjectNameInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        btnCreateNewProject.click();
      }
    });
    btnCreateNewProject.addEventListener("click", async () => {
      const name = (newProjectNameInput.value || "").trim() || (bookTitleEl?.value || "").trim() || "Nuevo Proyecto";
      try {
        const entry = await saveNamedProject(name, getProjectPayload());
        setCurrentProject(entry.id, entry.name);
        newProjectNameInput.value = "";
        await renderProjectsList();
        showToast(`✓ Proyecto «${entry.name}» guardado`, "success", "check-circle");
      } catch (e) {
        showToast("Error: " + e.message, "danger", "exclamation-triangle");
      }
    });
  }

  if (btnExportProject) {
    btnExportProject.addEventListener("click", () => {
      const payload = getProjectPayload();
      const jsonStr = serializeProject(payload);
      const safeName = (currentProjectName || "libro").toLowerCase().replace(/[^a-z0-9_-]/g, "_");
      downloadTextFile(`${safeName}.mandala.json`, jsonStr);
      showToast("✓ Archivo de proyecto descargado", "success", "download");
    });
  }

  if (btnImportProject && projectFileInput) {
    btnImportProject.addEventListener("click", () => projectFileInput.click());
    projectFileInput.addEventListener("change", async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const proj = deserializeProject(text);
        await applyProjectPayload(proj, proj.name || file.name.replace(".mandala.json", ""));
        showToast(`✓ Proyecto importado: «${currentProjectName}»`, "success", "upload");
      } catch (err) {
        showToast("Error al importar proyecto: " + err.message, "danger", "exclamation-triangle");
      } finally {
        projectFileInput.value = "";
      }
    });
  }

  // Activar autoguardado en eventos clave
  document.addEventListener("figures-changed", triggerAutoSave);
  window.addEventListener("beforeunload", () => {
    try { autoSaveProject(getProjectPayload()); } catch(e){}
  });

  // Restaurar el autoguardado al arrancar. La app escribe el diseño en la URL en cada cambio,
  // así que al recargar casi siempre hay parámetros: entonces el diseño sale de la URL y del
  // autoguardado sólo las imágenes (antes, con parámetros en la URL, se perdían al recargar).
  (async () => {
    try {
      const saved = await loadAutoSave();
      if (saved && saved.userFigures && saved.userFigures.length > 0 && !userFigures.length) {
        const urlHasState = !!(window.location.hash || window.location.search);
        // Los ajustes del libro no se toman de aquí: se guardan aparte en cada cambio
        // (localStorage) y son más recientes que este autoguardado
        const payload = { ...saved, bookSettings: undefined, bookOverrides: undefined, bookEdits: undefined };
        if (urlHasState) payload.state = undefined;
        // El proyecto abierto en esta pestaña manda sobre el del autoguardado, que puede ser anterior
        const open = currentProjectId ? { id: currentProjectId, name: currentProjectName } : null;
        await applyProjectPayload(payload, saved.name);
        if (open) setCurrentProject(open.id, open.name);
        console.log("Restored previous session from autosave");
      }
    } catch(e) {
      console.warn("Could not restore autosave:", e);
    }
  })();

    // Helper to detect if user is typing in any text control (including Shoelace web components)
  function isTyping(e) {
    const target = e.target;
    if (!target) return false;
    const tag = (target.tagName || "").toUpperCase();
    if (tag === "INPUT" || tag === "TEXTAREA" || tag.startsWith("SL-INPUT") || tag.startsWith("SL-TEXTAREA") || tag.startsWith("SL-SELECT")) {
      return true;
    }
    if (target.isContentEditable) return true;
    if (e.composedPath) {
      return e.composedPath().some(el => {
        const t = (el.tagName || "").toUpperCase();
        return t === "INPUT" || t === "TEXTAREA" || t.startsWith("SL-INPUT") || t.startsWith("SL-TEXTAREA");
      });
    }
    return false;
  }

  // ¿La tecla va a un control? Espacio activa botones y casillas, y las flechas mueven
  // deslizadores, pestañas, menús y listas: ahí no deben saltar los atajos (antes, Espacio
  // sobre un botón generaba otro diseño en vez de pulsarlo).
  const INTERACTIVE = /^(A|BUTTON|SELECT|SUMMARY|SL-[A-Z-]+)$/;
  function onControl(e) {
    const path = e.composedPath ? e.composedPath() : [e.target];
    return path.some(el => {
      if (!el || el === document || el === window || el === document.body || el === document.documentElement) return false;
      const t = (el.tagName || "").toUpperCase();
      if (el.id === "stage-container" || el.id === "stage") return false; // la vista previa sí usa atajos
      return INTERACTIVE.test(t) || (el.getAttribute && (el.getAttribute("role") || el.getAttribute("tabindex") === "0"));
    });
  }

  // Keyboard shortcuts for rapid production
  window.addEventListener("keydown", (e) => {
    // Ignore if typing in an input
    if (isTyping(e)) return;
    // En el editor de páginas y en la vista del libro, Ctrl+Z deshace la edición del libro
    const editing = document.getElementById("reviewDialog")?.open && !document.getElementById("pickDialog")?.open;
    if ((e.ctrlKey || e.metaKey) && !e.altKey && (editing || (bookPreview?.active() && !document.querySelector("sl-dialog[open]")))) {
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); bookPreview.undo(); return; }
      if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); bookPreview.redo(); return; }
    }
    // Ignorar atajos si hay algún diálogo modal abierto
    if (document.querySelector("sl-dialog[open]")) return;
    // Deshacer/rehacer (los tooltips lo anunciaban pero no estaba implementado)
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !bookPreview?.active()) {
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) { e.preventDefault(); undoBtn?.onclick?.(); return; }
      if (k === "y" || (k === "z" && e.shiftKey)) { e.preventDefault(); redoBtn?.onclick?.(); return; }
    }
    // Con Ctrl/Alt/Cmd la tecla es del navegador o del sistema; sobre un control, es del control
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (onControl(e)) return;

    const key = e.key.toLowerCase();

    // En el libro las flechas pasan páginas; los demás atajos cambian el diseño, que no se ve
    if (bookPreview?.active()) {
      if (key === "arrowright") bookPreview.turn(1);
      else if (key === "arrowleft") bookPreview.turn(-1);
      return;
    }

    if (key === "f") {
      const svg = stage.querySelector("svg");
      if (svg) flattenSvgElement(svg);
    } else if (key === "arrowright" || key === "n") {
      // Next seed
      state.seed = ((state.seed >>> 0) + 1) >>> 0;
      seedInputEl.value = String(state.seed);
      update();
    } else if (key === "arrowleft" || key === "p") {
      // Previous seed
      state.seed = ((state.seed >>> 0) - 1) >>> 0;
      seedInputEl.value = String(state.seed);
      update();
    } else if (key === " " || key === "r") {
      // Random seed
      e.preventDefault();
      state.seed = randomSeed32() >>> 0;
      seedInputEl.value = String(state.seed);
      update();
    } else if (key === "s" && !e.ctrlKey && !e.metaKey) {
      saveFavBtn.onclick();
    }
  });
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').then(reg => {
      console.log('SW registered!', reg);
    }).catch(err => {
      console.log('SW registration failed!', err);
    });
  });
}

// Restore uploaded image from sessionStorage if present
const savedImage = sessionStorage.getItem("mandala_uploaded_image");
if (savedImage) {
  const img = new Image();
  img.onload = () => {
    currentImage = img;
    reprocessImage();
  };
  img.src = savedImage;
}

bindUI();
render();
// El diseño inicial es el primer paso del historial: sin él, el primer cambio no se podía deshacer
historyMan.push(state);
updateUndoRedoButtons();
