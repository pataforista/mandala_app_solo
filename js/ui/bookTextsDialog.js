// js/ui/bookTextsDialog.js
// Editor de los textos del libro: una pestaña por página, los campos ya escritos y la página
// dibujada al lado mientras se escribe. Todo se guarda solo.
import { BOOK_TEXTS, TEXT_PAGES, defaultText, textOf, setText } from "../core/bookTexts.js";

const byId = (id) => document.getElementById(id);

/**
 * api: { get(), set(edits), lang(), onChange(), hasChapter(key), draw(page, field) -> HTMLElement | null }
 * draw recibe la página de TEXT_PAGES y el campo activo; null si esa página no está en el libro.
 */
export function setupBookTextsDialog(api) {
  const dialog = byId("textsDialog"), tabs = byId("textsTabs"), form = byId("textsForm"), view = byId("textsPreview"), note = byId("textsNote");
  let page = TEXT_PAGES[0], field = page.fields[0], timer = null;

  const toggleOf = (p) => (p.toggle ? byId(p.toggle) : null);
  const preview = () => {
    clearTimeout(timer);
    const off = page.toggle && !page.special && !toggleOf(page)?.checked;
    let el = null;
    try { el = api.draw(page, field); } catch (err) { console.error("Vista previa del texto:", err); }
    view.replaceChildren(...(el ? [el] : []));
    view.classList.toggle("off", !!off);
    note.textContent = off ? "Esta página no está en el libro. Marca «Incluir esta página» para imprimirla."
      : el ? "Así se imprimirá." : page.missing || "";
  };
  const later = () => { clearTimeout(timer); timer = setTimeout(preview, 180); };

  const row = (f) => {
    const box = document.createElement("div"), id = `tx_${f.key}`, source = f.source ? byId(f.source) : null;
    const label = document.createElement("label"), input = document.createElement(f.rows ? "textarea" : "input");
    const foot = document.createElement("div"), count = document.createElement("span"), reset = document.createElement("button");
    const original = f.source ? "" : defaultText(f.key, api.lang());
    box.className = "tx-field";
    label.htmlFor = input.id = id;
    label.textContent = f.label;
    input.maxLength = f.max;
    if (f.rows) input.rows = f.rows; else input.type = "text";
    if (f.placeholder) input.placeholder = f.placeholder;
    if (f.key === "title") input.placeholder = (BOOK_TEXTS[api.lang()] || BOOK_TEXTS.es).defaultTitle;
    input.value = source ? source.value || "" : textOf(api.get(), f.key, api.lang());
    foot.className = "tx-foot";
    count.className = "hint";
    reset.type = "button";
    reset.className = "tx-reset";
    reset.textContent = "Volver al texto original";
    const status = () => {
      // El contador sólo aparece cerca del tope
      count.textContent = input.value.length > f.max * 0.8 ? `${input.value.length} de ${f.max}` : "";
      reset.hidden = !original || input.value.trim() === original;
    };
    const save = () => {
      if (source) { source.value = input.value; source.dispatchEvent(new CustomEvent("sl-input", { bubbles: true })); }
      else api.set(setText(api.get(), f.key, api.lang(), input.value));
      status(); later();
    };
    input.addEventListener("input", save);
    input.addEventListener("focus", () => { if (field !== f) { field = f; later(); } });
    // Un texto de contenido no puede quedar vacío: al salir vuelve el original, a la vista
    input.addEventListener("change", () => { if (original && !input.value.trim()) { input.value = original; save(); } api.onChange(); });
    reset.addEventListener("click", () => { input.value = original; save(); api.onChange(); input.focus(); });
    foot.append(count, reset);
    box.append(label, input, foot);
    status();
    return box;
  };

  const render = () => {
    tabs.replaceChildren(...TEXT_PAGES.map((p) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "recipe-pill";
      b.dataset.page = p.id;
      b.textContent = p.name;
      b.setAttribute("aria-pressed", String(p === page));
      b.addEventListener("click", () => { page = p; field = p.fields[0]; render(); tabs.querySelector(`[data-page="${p.id}"]`)?.focus(); });
      return b;
    }));
    // De los capítulos, sólo los que lleva este libro
    const fields = page.fields.filter(f => !f.chapter || api.hasChapter(f.chapter));
    if (!fields.includes(field)) field = fields[0] || page.fields[0];
    const rows = fields.map(row), toggle = toggleOf(page);
    if (toggle) {
      const label = document.createElement("label"), check = document.createElement("input");
      label.className = "tx-toggle";
      check.type = "checkbox";
      check.checked = !!toggle.checked;
      check.addEventListener("change", () => {
        toggle.checked = check.checked;
        toggle.dispatchEvent(new CustomEvent("sl-change", { bubbles: true }));
        if (page.special) render(); else preview();
      });
      label.append(check, page.special ? " Agrupar el libro en capítulos" : " Incluir esta página en el libro");
      rows.unshift(label);
    }
    form.replaceChildren(...rows);
    preview();
  };

  byId("textsClose")?.addEventListener("click", () => dialog.hide());
  dialog?.addEventListener("sl-after-hide", (e) => { if (e.target === dialog) { clearTimeout(timer); api.onChange(); } });
  return {
    open(id) {
      const p = TEXT_PAGES.find(q => q.id === id);
      if (p) { page = p; field = p.fields[0]; }
      render();
      dialog.show();
    },
  };
}
