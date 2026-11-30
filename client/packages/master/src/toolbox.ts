import {
  eraseTiles,
  moveSelection,
  normalizeRect,
  paintTiles,
  rectangle,
  room,
  wallLine,
  type AssetDef,
  type Command,
  type Pos,
  type RectSpan,
  type Scenario,
} from "@ctt/core";

/** Herramientas del constructor. Los atajos por defecto son una propuesta configurable. */
export type ToolId = "brush" | "rect" | "wall" | "room" | "select" | "erase";

export const TOOL_SHORTCUTS: Readonly<Record<string, ToolId>> = {
  b: "brush",
  r: "rect",
  w: "wall",
  q: "room",
  v: "select",
  e: "erase",
};

export const TOOL_LABELS: Readonly<Record<ToolId, string>> = {
  brush: "Pincel",
  rect: "Rectángulo",
  wall: "Muro",
  room: "Sala",
  select: "Selección",
  erase: "Borrar",
};

/** Contexto que necesita una herramienta para generar su comando. */
export interface ToolContext {
  readonly scenario: Scenario;
  readonly layerId: string;
  /** Capa de muros, usada por la herramienta Sala. */
  readonly wallLayerId: string;
  readonly floorLayerId: string;
  readonly asset: AssetDef;
  readonly wallAsset: AssetDef;
  readonly floorAsset: AssetDef;
  readonly doorAsset: AssetDef | undefined;
}

/**
 * Traduce un gesto (arrastre de `from` a `to`) en un comando de core.
 * Es pura: no conoce el DOM ni el render, así que se prueba sin navegador.
 */
export function gestureCommand(
  tool: ToolId,
  ctx: ToolContext,
  from: Pos,
  to: Pos,
  opts: { outlineOnly?: boolean; selection?: RectSpan | null } = {},
): Command {
  switch (tool) {
    case "brush":
      return paintTiles(ctx.scenario, ctx.layerId, lineCells(from, to), ctx.asset);
    case "rect":
      return rectangle(
        ctx.scenario,
        ctx.layerId,
        normalizeRect(from, to),
        ctx.asset,
        opts.outlineOnly ?? false,
      );
    case "wall":
      return wallLine(ctx.scenario, ctx.layerId, from, to, ctx.asset);
    case "room": {
      const span = normalizeRect(from, to);
      return room(ctx.scenario, ctx.floorLayerId, ctx.wallLayerId, span, ctx.floorAsset, ctx.wallAsset);
    }
    case "select": {
      const span = opts.selection ?? normalizeRect(from, from);
      return moveSelection(ctx.scenario, ctx.layerId, span, to.x - from.x, to.y - from.y);
    }
    case "erase":
      return eraseTiles(ctx.scenario, ctx.layerId, lineCells(from, to));
  }
}

/** Casillas de una línea recta entre dos puntos (Bresenham), incluidos extremos. */
export function lineCells(from: Pos, to: Pos): Pos[] {
  const cells: Pos[] = [];
  let x0 = from.x;
  let y0 = from.y;
  const dx = Math.abs(to.x - x0);
  const dy = -Math.abs(to.y - y0);
  const sx = x0 < to.x ? 1 : -1;
  const sy = y0 < to.y ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    cells.push({ x: x0, y: y0 });
    if (x0 === to.x && y0 === to.y) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
  return cells;
}
