import { BUILTIN_ASSETS, findLayer, type AssetDef, type PropDef } from "@ctt/core";
import { TOOL_LABELS, type ToolId } from "./toolbox.js";
import type { Editor } from "./editor.js";

const TOOL_ORDER: ToolId[] = ["brush", "rect", "wall", "room", "select", "erase"];

/**
 * Panel del constructor en DOM: herramientas, paleta, capas, inspector y acciones de archivo.
 * El inspector se genera a partir de las propiedades que declara cada definición de asset.
 */
export class MasterPanel {
  private readonly root: HTMLElement;
  private readonly toolbar = el("div", "ctt-row");
  private readonly palette = el("div", "ctt-list");
  private readonly layers = el("select");
  private readonly inspector = el("div", "ctt-inspector");
  private readonly status = el("div", "ctt-status");
  private readonly undoBtn = button("Deshacer", () => this.editor.undo());
  private readonly redoBtn = button("Rehacer", () => this.editor.redo());

  constructor(
    host: HTMLElement,
    private readonly editor: Editor,
    private readonly assets: readonly AssetDef[] = BUILTIN_ASSETS,
    private readonly fileActions: { save(): void; load(): void; newScenario(): void },
  ) {
    this.root = el("div", "ctt-panel");
    this.root.innerHTML = `<style>
      .ctt-panel { position: fixed; top: 8px; left: 8px; width: 260px; max-height: calc(100vh - 16px); overflow: auto;
        background: rgba(20,22,27,.92); color: #e6e6e6; font: 13px system-ui, sans-serif; padding: 10px; border-radius: 8px; box-sizing: border-box; }
      .ctt-panel h3 { margin: 10px 0 4px; font-size: 12px; text-transform: uppercase; color: #9aa3b2; }
      .ctt-row { display: flex; flex-wrap: wrap; gap: 4px; }
      .ctt-panel button, .ctt-panel select { background: #2b3038; color: #e6e6e6; border: 1px solid #3a4150; border-radius: 4px; padding: 4px 8px; cursor: pointer; }
      .ctt-panel button.on { background: #3d6fb6; border-color: #5b8fd8; }
      .ctt-panel button:disabled { opacity: .4; cursor: default; }
      .ctt-list { display: flex; flex-direction: column; gap: 4px; }
      .ctt-swatch { display: inline-block; width: 12px; height: 12px; border-radius: 2px; margin-right: 6px; vertical-align: middle; }
      .ctt-inspector label { display: block; margin: 4px 0; }
      .ctt-inspector input, .ctt-inspector select { width: 100%; box-sizing: border-box; background: #22262e; color: #e6e6e6; border: 1px solid #3a4150; border-radius: 4px; padding: 3px; }
      .ctt-status { margin-top: 8px; color: #9aa3b2; font-size: 12px; }
    </style>`;
    this.root.append(
      el("h3", "", "Herramientas"),
      this.toolbar,
      el("h3", "", "Asset"),
      this.palette,
      el("h3", "", "Capa"),
      this.layers,
      el("h3", "", "Historial"),
      row(this.undoBtn, this.redoBtn),
      el("h3", "", "Archivo"),
      row(
        button("Nuevo", () => this.fileActions.newScenario()),
        button("Cargar", () => this.fileActions.load()),
        button("Guardar", () => this.fileActions.save()),
      ),
      el("h3", "", "Inspector"),
      this.inspector,
      this.status,
    );
    host.appendChild(this.root);
    this.buildToolbar();
    this.buildPalette();
    this.buildLayers();
    this.render();
  }

  /** Actualiza botones, inspector y estado según el editor. */
  render(): void {
    for (const btn of this.toolbar.querySelectorAll("button")) {
      btn.classList.toggle("on", btn.dataset.tool === this.editor.tool);
    }
    for (const btn of this.palette.querySelectorAll("button")) {
      btn.classList.toggle("on", btn.dataset.asset === this.editor.assetId);
    }
    this.undoBtn.disabled = !this.editor.history.canUndo;
    this.redoBtn.disabled = !this.editor.history.canRedo;
    this.renderInspector();
    this.status.textContent = `${TOOL_LABELS[this.editor.tool]} · capa ${findLayer(this.editor.scenario, this.editor.layerId)?.name ?? "?"} · ${this.editor.scenario.name}`;
  }

  setMessage(text: string): void {
    this.status.textContent = text;
  }

  private buildToolbar(): void {
    for (const tool of TOOL_ORDER) {
      const b = button(TOOL_LABELS[tool], () => this.editor.setTool(tool));
      b.dataset.tool = tool;
      this.toolbar.appendChild(b);
    }
  }

  private buildPalette(): void {
    for (const def of this.assets) {
      const b = button("", () => {
        this.editor.assetId = def.id;
        // Las capas del prototipo tienen el mismo id que su tipo (floor, walls, objects, master).
        this.editor.layerId = def.layer;
        this.layers.value = this.editor.layerId;
        this.editor.setTool(this.editor.tool);
      });
      b.dataset.asset = def.id;
      b.append(swatch(def.color), def.name);
      this.palette.appendChild(b);
    }
  }

  private buildLayers(): void {
    for (const layer of this.editor.scenario.layers) {
      const opt = el("option", "", layer.name) as HTMLOptionElement;
      opt.value = layer.id;
      this.layers.appendChild(opt);
    }
    this.layers.value = this.editor.layerId;
    this.layers.addEventListener("change", () => {
      this.editor.layerId = this.layers.value;
      this.render();
    });
  }

  /** Inspector generado desde las propiedades declaradas por la definición. */
  private renderInspector(): void {
    this.inspector.replaceChildren();
    const inst = this.editor.inspected;
    if (!inst) {
      this.inspector.append(el("div", "ctt-status", "Haz clic con Selección sobre un objeto."));
      return;
    }
    const def = this.assets.find((a) => a.id === inst.assetId);
    if (!def) return;
    this.inspector.append(el("div", "", `${def.name} (${inst.x}, ${inst.y})`));

    if (def.states.length > 0) {
      const select = el("select") as HTMLSelectElement;
      for (const s of def.states) {
        const opt = el("option", "", s) as HTMLOptionElement;
        opt.value = s;
        select.appendChild(opt);
      }
      select.value = inst.state ?? def.defaultState ?? def.states[0]!;
      select.addEventListener("change", () => this.editor.setInspectedProp({ state: select.value }));
      this.inspector.append(labelled("Estado", select));
    }

    for (const prop of def.props) {
      this.inspector.append(this.propField(prop, inst.props[prop.key]));
    }
  }

  private propField(prop: PropDef, current: unknown): HTMLElement {
    const inst = this.editor.inspected!;
    const apply = (value: string | number | boolean) =>
      this.editor.setInspectedProp({ props: { ...inst.props, [prop.key]: value } });
    let input: HTMLInputElement | HTMLSelectElement;
    if (prop.type === "choice") {
      const select = el("select") as HTMLSelectElement;
      for (const o of prop.options ?? []) {
        const opt = el("option", "", o) as HTMLOptionElement;
        opt.value = o;
        select.appendChild(opt);
      }
      select.value = String(current ?? prop.defaultValue);
      select.addEventListener("change", () => apply(select.value));
      input = select;
    } else if (prop.type === "boolean") {
      const box = el("input") as HTMLInputElement;
      box.type = "checkbox";
      box.checked = Boolean(current ?? prop.defaultValue);
      box.addEventListener("change", () => apply(box.checked));
      input = box;
    } else {
      const field = el("input") as HTMLInputElement;
      field.type = prop.type === "number" ? "number" : "text";
      field.value = String(current ?? prop.defaultValue);
      field.addEventListener("change", () =>
        apply(prop.type === "number" ? Number(field.value) : field.value),
      );
      input = field;
    }
    return labelled(prop.label, input);
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls = "", text = ""): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text) node.textContent = text;
  return node;
}

function button(label: string, onClick: () => void): HTMLButtonElement {
  const b = el("button", "", label);
  b.type = "button";
  b.addEventListener("click", onClick);
  return b;
}

function row(...nodes: HTMLElement[]): HTMLElement {
  const r = el("div", "ctt-row");
  r.append(...nodes);
  return r;
}

function labelled(text: string, input: HTMLElement): HTMLElement {
  const l = el("label", "", text);
  l.appendChild(input);
  return l;
}

function swatch(color: number): HTMLElement {
  const s = el("span", "ctt-swatch");
  s.style.background = `#${color.toString(16).padStart(6, "0")}`;
  return s;
}
