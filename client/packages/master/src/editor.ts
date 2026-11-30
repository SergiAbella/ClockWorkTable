import {
  History,
  applyCommand,
  eraseTiles,
  findAsset,
  findLayer,
  instanceAt,
  moveSelection,
  normalizeRect,
  paintTiles,
  updateInstance,
  type AssetDef,
  type Command,
  type Instance,
  type Pos,
  type RectSpan,
  type Scenario,
} from "@ctt/core";
import type { Board, TilePointerEvent } from "@ctt/render";
import {
  TOOL_SHORTCUTS,
  gestureCommand,
  lineCells,
  type ToolContext,
  type ToolId,
} from "./toolbox.js";

export interface EditorOptions {
  readonly assets: readonly AssetDef[];
  /** Llamado tras cada cambio de estado de la UI (herramienta, selección, historial...). */
  readonly onChange: () => void;
}

interface Drag {
  readonly start: Pos;
  current: Pos;
  /** Casillas tocadas por el pincel o el borrador durante el trazo. */
  cells: Pos[];
  readonly mode: "gesture" | "move";
  readonly shift: boolean;
}

/**
 * Controlador del constructor: traduce gestos del tablero en comandos y mantiene
 * herramienta, capa, selección e historial. Durante un arrastre muestra una vista previa
 * sin tocar el historial; al soltar confirma un único comando (un trazo = un deshacer).
 */
export class Editor {
  readonly history: History;
  tool: ToolId = "brush";
  layerId = "floor";
  assetId = "floor";
  selection: RectSpan | null = null;
  inspected: Instance | null = null;
  private drag: Drag | null = null;

  constructor(
    private readonly board: Board,
    private readonly opts: EditorOptions,
    initial: Scenario,
  ) {
    this.history = new History(initial);
  }

  get scenario(): Scenario {
    return this.history.current;
  }

  get asset(): AssetDef {
    const def = findAsset(this.opts.assets, this.assetId);
    if (!def) throw new Error(`Asset no encontrado: ${this.assetId}`);
    return def;
  }

  /** Conecta el tablero y el teclado con el editor. */
  attach(): void {
    this.board.setHandlers({
      down: (e) => this.onDown(e),
      move: (e) => this.onMove(e),
      up: (e) => this.onUp(e),
    });
    window.addEventListener("keydown", (e) => this.onKey(e));
    this.refresh();
  }

  setTool(tool: ToolId): void {
    this.tool = tool;
    this.opts.onChange();
  }

  /** Redibuja el tablero con el escenario confirmado y avisa a la UI. */
  refresh(): void {
    this.board.setScene(this.scenario, this.opts.assets);
    this.board.invalidate();
    this.opts.onChange();
  }

  /** Sustituye el escenario (p. ej. al cargar) y limpia historial y selección. */
  load(next: Scenario): void {
    this.history.reset(next);
    this.selection = null;
    this.inspected = null;
    this.refresh();
  }

  undo(): void {
    this.history.undo();
    this.refresh();
  }

  redo(): void {
    this.history.redo();
    this.refresh();
  }

  /** Cambia una propiedad o el estado de la instancia inspeccionada. */
  setInspectedProp(patch: { props?: Instance["props"]; state?: string | null }): void {
    const target = this.inspected;
    if (!target) return;
    this.history.execute(updateInstance(this.layerId, target, patch));
    this.inspected = instanceAt(findLayer(this.scenario, this.layerId)!, target.x, target.y) ?? null;
    this.refresh();
  }

  private toolContext(): ToolContext {
    return {
      scenario: this.scenario,
      layerId: this.layerId,
      wallLayerId: "walls",
      floorLayerId: "floor",
      asset: this.asset,
      wallAsset: findAsset(this.opts.assets, "wall")!,
      floorAsset: findAsset(this.opts.assets, "floor")!,
      doorAsset: findAsset(this.opts.assets, "door"),
    };
  }

  /** Comando que representa el gesto actual (sirve tanto para vista previa como para confirmar). */
  private currentCommand(drag: Drag): Command {
    switch (this.tool) {
      case "brush":
        return paintTiles(this.scenario, this.layerId, drag.cells, this.asset);
      case "erase":
        return eraseTiles(this.scenario, this.layerId, drag.cells);
      case "select":
        if (drag.mode === "move" && this.selection) {
          return moveSelection(
            this.scenario,
            this.layerId,
            this.selection,
            drag.current.x - drag.start.x,
            drag.current.y - drag.start.y,
          );
        }
        return { label: "Selección", changes: [] };
      default:
        return gestureCommand(this.tool, this.toolContext(), drag.start, drag.current, {
          outlineOnly: drag.shift,
        });
    }
  }

  private onDown(e: TilePointerEvent): void {
    const pos = { x: e.x, y: e.y };
    const inside =
      this.selection !== null &&
      pos.x >= this.selection.x0 &&
      pos.x <= this.selection.x1 &&
      pos.y >= this.selection.y0 &&
      pos.y <= this.selection.y1;
    const mode = this.tool === "select" && inside ? "move" : "gesture";
    this.drag = { start: pos, current: pos, cells: [pos], mode, shift: e.shift };
  }

  private onMove(e: TilePointerEvent): void {
    const drag = this.drag;
    if (!drag) return;
    const pos = { x: e.x, y: e.y };
    if (this.tool === "brush" || this.tool === "erase") {
      const last = drag.cells[drag.cells.length - 1] ?? drag.start;
      drag.cells.push(...lineCells(last, pos).slice(1));
    }
    drag.current = pos;
    const cmd = this.currentCommand(drag);
    this.board.setScene(applyCommand(this.scenario, cmd), this.opts.assets);
    this.board.invalidate();
  }

  private onUp(_e: TilePointerEvent): void {
    const drag = this.drag;
    this.drag = null;
    if (!drag) return;

    if (this.tool === "select") {
      this.finishSelect(drag);
      return;
    }
    this.history.execute(this.currentCommand(drag));
    this.refresh();
  }

  private finishSelect(drag: Drag): void {
    if (drag.mode === "move" && this.selection) {
      const dx = drag.current.x - drag.start.x;
      const dy = drag.current.y - drag.start.y;
      if (dx !== 0 || dy !== 0) {
        this.history.execute(this.currentCommand(drag));
        this.selection = {
          x0: this.selection.x0 + dx,
          y0: this.selection.y0 + dy,
          x1: this.selection.x1 + dx,
          y1: this.selection.y1 + dy,
        };
      }
      this.refresh();
      return;
    }
    const to = drag.current;
    const isClick = drag.start.x === to.x && drag.start.y === to.y;
    if (isClick) {
      this.selection = null;
      this.inspected = instanceAt(findLayer(this.scenario, this.layerId)!, to.x, to.y) ?? null;
    } else {
      this.selection = normalizeRect(drag.start, to);
      this.inspected = null;
    }
    this.refresh();
  }

  private onKey(e: KeyboardEvent): void {
    const target = e.target as HTMLElement | null;
    if (target && ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName)) return;
    const mod = e.ctrlKey || e.metaKey;
    const key = e.key.toLowerCase();
    if (mod && key === "z" && !e.shiftKey) {
      e.preventDefault();
      this.undo();
    } else if ((mod && key === "y") || (mod && key === "z" && e.shiftKey)) {
      e.preventDefault();
      this.redo();
    } else if (!mod && TOOL_SHORTCUTS[key] !== undefined) {
      this.setTool(TOOL_SHORTCUTS[key]);
    }
  }
}
