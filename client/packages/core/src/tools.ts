import type { AssetDef } from "./assets.js";
import type { Command, TileChange } from "./commands.js";
import { instanceAt, instantiate, type Instance, type Scenario } from "./scenario.js";

export interface Pos {
  readonly x: number;
  readonly y: number;
}

/** Construye un comando a partir de cambios de casilla, descartando los que no alteran nada. */
function buildCommand(label: string, changes: TileChange[]): Command {
  const effective = changes.filter((c) => !sameInstance(c.before, c.after));
  return { label, changes: effective };
}

function sameInstance(a: Instance | null, b: Instance | null): boolean {
  if (a === null || b === null) return a === b;
  return JSON.stringify(a) === JSON.stringify(b);
}

/** Pone un asset en una casilla de una capa (sustituye lo que hubiera). */
function placeChange(s: Scenario, layerId: string, pos: Pos, def: AssetDef): TileChange {
  const layer = s.layers.find((l) => l.id === layerId);
  const before = layer ? (instanceAt(layer, pos.x, pos.y) ?? null) : null;
  return { layerId, x: pos.x, y: pos.y, before, after: instantiate(def, pos.x, pos.y) };
}

function clearChange(s: Scenario, layerId: string, pos: Pos): TileChange {
  const layer = s.layers.find((l) => l.id === layerId);
  const before = layer ? (instanceAt(layer, pos.x, pos.y) ?? null) : null;
  return { layerId, x: pos.x, y: pos.y, before, after: null };
}

/** Rectángulo inclusivo a partir de dos esquinas, en cualquier orden. */
export interface RectSpan {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export function normalizeRect(a: Pos, b: Pos): RectSpan {
  return {
    x0: Math.min(a.x, b.x),
    y0: Math.min(a.y, b.y),
    x1: Math.max(a.x, b.x),
    y1: Math.max(a.y, b.y),
  };
}

/** Herramienta pincel: pinta casillas (un trazo = un comando). */
export function paintTiles(s: Scenario, layerId: string, cells: Pos[], def: AssetDef): Command {
  return buildCommand(
    `Pincel (${def.name})`,
    cells.map((p) => placeChange(s, layerId, p, def)),
  );
}

/** Rectángulo: rellena un área; con `outlineOnly` solo dibuja el borde (Mayús). */
export function rectangle(
  s: Scenario,
  layerId: string,
  span: RectSpan,
  def: AssetDef,
  outlineOnly = false,
): Command {
  const cells: Pos[] = [];
  for (let y = span.y0; y <= span.y1; y++) {
    for (let x = span.x0; x <= span.x1; x++) {
      const onEdge = x === span.x0 || x === span.x1 || y === span.y0 || y === span.y1;
      if (!outlineOnly || onEdge) cells.push({ x, y });
    }
  }
  return { ...paintTiles(s, layerId, cells, def), label: `Rectángulo (${def.name})` };
}

/**
 * Muro: arrastrar dibuja un segmento recto (horizontal o vertical, según el eje dominante).
 * Las esquinas se resuelven al dibujar con las casillas vecinas, no con casos especiales.
 */
export function wallLine(s: Scenario, layerId: string, from: Pos, to: Pos, def: AssetDef): Command {
  const cells: Pos[] = [];
  if (Math.abs(to.x - from.x) >= Math.abs(to.y - from.y)) {
    const step = to.x >= from.x ? 1 : -1;
    for (let x = from.x; x !== to.x + step; x += step) cells.push({ x, y: from.y });
  } else {
    const step = to.y >= from.y ? 1 : -1;
    for (let y = from.y; y !== to.y + step; y += step) cells.push({ x: from.x, y });
  }
  return paintTiles(s, layerId, cells, def);
}

/**
 * Sala: suelo dentro del rectángulo y muros en el perímetro, en un solo arrastre.
 * Si `doorAt` cae sobre el perímetro, sustituye ese muro por una puerta.
 */
export function room(
  s: Scenario,
  floorLayerId: string,
  wallLayerId: string,
  span: RectSpan,
  floorDef: AssetDef,
  wallDef: AssetDef,
  doorAt?: { pos: Pos; def: AssetDef },
): Command {
  const floorCells: Pos[] = [];
  const wallCells: Pos[] = [];
  for (let y = span.y0; y <= span.y1; y++) {
    for (let x = span.x0; x <= span.x1; x++) {
      const onEdge = x === span.x0 || x === span.x1 || y === span.y0 || y === span.y1;
      if (onEdge) wallCells.push({ x, y });
      else floorCells.push({ x, y });
    }
  }
  const changes: TileChange[] = [
    ...floorCells.map((p) => placeChange(s, floorLayerId, p, floorDef)),
    ...wallCells.map((p) =>
      doorAt && doorAt.pos.x === p.x && doorAt.pos.y === p.y
        ? placeChange(s, wallLayerId, p, doorAt.def)
        : placeChange(s, wallLayerId, p, wallDef),
    ),
  ];
  return buildCommand(`Sala (${wallDef.name})`, changes);
}

/** Selección: mueve las instancias de la capa que caen dentro de `span` por (dx, dy). */
export function moveSelection(
  s: Scenario,
  layerId: string,
  span: RectSpan,
  dx: number,
  dy: number,
): Command {
  const layer = s.layers.find((l) => l.id === layerId);
  if (!layer || (dx === 0 && dy === 0)) return { label: "Mover", changes: [] };
  const selected = layer.instances.filter(
    (i) => i.x >= span.x0 && i.x <= span.x1 && i.y >= span.y0 && i.y <= span.y1,
  );
  const changes: TileChange[] = [];
  for (const inst of selected) {
    changes.push({ layerId, x: inst.x, y: inst.y, before: inst, after: null });
  }
  for (const inst of selected) {
    const target = { x: inst.x + dx, y: inst.y + dy };
    const occupant = instanceAt(layer, target.x, target.y);
    if (occupant && !selected.includes(occupant)) {
      changes.push({ layerId, x: target.x, y: target.y, before: occupant, after: null });
    }
    changes.push({ layerId, x: target.x, y: target.y, before: null, after: { ...inst, x: target.x, y: target.y } });
  }
  return buildCommand("Mover selección", mergeChanges(changes));
}

/** Cambia valores de propiedades o el estado de una instancia existente (inspector). */
export function updateInstance(
  layerId: string,
  target: Instance,
  patch: { props?: Instance["props"]; state?: string | null },
): Command {
  const after: Instance = {
    ...target,
    props: patch.props ?? target.props,
    state: patch.state !== undefined ? patch.state : target.state,
  };
  return buildCommand("Editar propiedades", [
    { layerId, x: target.x, y: target.y, before: target, after },
  ]);
}

/** Borra las casillas indicadas de una capa. */
export function eraseTiles(s: Scenario, layerId: string, cells: Pos[]): Command {
  return buildCommand(
    "Borrar",
    cells.map((p) => clearChange(s, layerId, p)),
  );
}

/**
 * Combina cambios sobre la misma casilla: se conserva el `before` más antiguo y el `after` final,
 * para que el comando invierta limpiamente.
 */
function mergeChanges(changes: TileChange[]): TileChange[] {
  const byKey = new Map<string, TileChange>();
  for (const c of changes) {
    const key = `${c.layerId}:${c.x}:${c.y}`;
    const prev = byKey.get(key);
    if (!prev) {
      byKey.set(key, c);
    } else {
      byKey.set(key, { ...prev, after: c.after });
    }
  }
  return [...byKey.values()];
}
