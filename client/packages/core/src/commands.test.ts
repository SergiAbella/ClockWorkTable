import { describe, expect, it } from "vitest";
import { BUILTIN_ASSETS, findAsset, type AssetDef } from "./assets.js";
import { History } from "./commands.js";
import {
  createEmptyScenario,
  instanceAt,
  findLayer,
  parseScenario,
  serializeScenario,
  type Scenario,
} from "./scenario.js";
import {
  eraseTiles,
  moveSelection,
  normalizeRect,
  paintTiles,
  rectangle,
  room,
  wallLine,
} from "./tools.js";

const floor = findAsset(BUILTIN_ASSETS, "floor") as AssetDef;
const wall = findAsset(BUILTIN_ASSETS, "wall") as AssetDef;
const door = findAsset(BUILTIN_ASSETS, "door") as AssetDef;

function fresh(): Scenario {
  return createEmptyScenario("s1", "Prueba");
}

function countIn(s: Scenario, layerId: string): number {
  return findLayer(s, layerId)?.instances.length ?? 0;
}

describe("pincel y deshacer/rehacer", () => {
  it("pintar una casilla y deshacer la acción la deja como estaba", () => {
    const h = new History(fresh());
    h.execute(paintTiles(h.current, "floor", [{ x: 2, y: 3 }], floor));
    expect(instanceAt(findLayer(h.current, "floor")!, 2, 3)?.assetId).toBe("floor");
    h.undo();
    expect(countIn(h.current, "floor")).toBe(0);
    h.redo();
    expect(countIn(h.current, "floor")).toBe(1);
  });

  it("un comando nuevo borra el historial de rehacer", () => {
    const h = new History(fresh());
    h.execute(paintTiles(h.current, "floor", [{ x: 0, y: 0 }], floor));
    h.undo();
    h.execute(paintTiles(h.current, "floor", [{ x: 1, y: 1 }], floor));
    expect(h.canRedo).toBe(false);
  });

  it("pintar encima sustituye la instancia y deshacer recupera la anterior", () => {
    const h = new History(fresh());
    h.execute(paintTiles(h.current, "walls", [{ x: 0, y: 0 }], wall));
    h.execute(paintTiles(h.current, "walls", [{ x: 0, y: 0 }], door));
    expect(instanceAt(findLayer(h.current, "walls")!, 0, 0)?.assetId).toBe("door");
    h.undo();
    expect(instanceAt(findLayer(h.current, "walls")!, 0, 0)?.assetId).toBe("wall");
  });

  it("un trazo vacío no crea entrada en el historial", () => {
    const h = new History(fresh());
    h.execute(eraseTiles(h.current, "floor", [{ x: 9, y: 9 }]));
    expect(h.canUndo).toBe(false);
  });
});

describe("rectángulo", () => {
  it("rellena el área completa y solo el borde con outlineOnly", () => {
    const s = fresh();
    const span = normalizeRect({ x: 0, y: 0 }, { x: 3, y: 2 });
    const full = rectangle(s, "floor", span, floor);
    expect(full.changes).toHaveLength(12);
    const outline = rectangle(s, "floor", span, floor, true);
    expect(outline.changes).toHaveLength(10);
  });

  it("normaliza esquinas arrastradas en cualquier sentido", () => {
    expect(normalizeRect({ x: 5, y: 5 }, { x: 1, y: 2 })).toEqual({ x0: 1, y0: 2, x1: 5, y1: 5 });
  });
});

describe("muro", () => {
  it("dibuja un segmento horizontal según el eje dominante", () => {
    const cmd = wallLine(fresh(), "walls", { x: 0, y: 0 }, { x: 4, y: 1 }, wall);
    const ys = new Set(cmd.changes.map((c) => c.y));
    expect(cmd.changes).toHaveLength(5);
    expect([...ys]).toEqual([0]);
  });

  it("dibuja un segmento vertical hacia atrás", () => {
    const cmd = wallLine(fresh(), "walls", { x: 2, y: 4 }, { x: 2, y: 1 }, wall);
    expect(cmd.changes.map((c) => c.y).sort((a, b) => a - b)).toEqual([1, 2, 3, 4]);
  });
});

describe("sala", () => {
  it("crea suelo dentro y muros en el perímetro en un solo comando", () => {
    const s = fresh();
    const span = normalizeRect({ x: 0, y: 0 }, { x: 4, y: 3 });
    const cmd = room(s, "floor", "walls", span, floor, wall);
    const h = new History(s);
    h.execute(cmd);
    expect(countIn(h.current, "floor")).toBe(3 * 2);
    expect(countIn(h.current, "walls")).toBe(5 * 2 + 2 * 2);
    h.undo();
    expect(countIn(h.current, "floor")).toBe(0);
    expect(countIn(h.current, "walls")).toBe(0);
  });

  it("una puerta sustituye el muro indicado del perímetro", () => {
    const s = fresh();
    const span = normalizeRect({ x: 0, y: 0 }, { x: 4, y: 4 });
    const cmd = room(s, "floor", "walls", span, floor, wall, { pos: { x: 2, y: 0 }, def: door });
    const h = new History(s);
    h.execute(cmd);
    expect(instanceAt(findLayer(h.current, "walls")!, 2, 0)?.assetId).toBe("door");
    expect(instanceAt(findLayer(h.current, "walls")!, 2, 0)?.state).toBe("cerrada");
  });
});

describe("selección", () => {
  it("mueve las instancias de la selección y respeta los destinos ocupados", () => {
    const h = new History(fresh());
    h.execute(paintTiles(h.current, "objects", [{ x: 0, y: 0 }, { x: 1, y: 0 }], floor));
    const span = normalizeRect({ x: 0, y: 0 }, { x: 0, y: 0 });
    h.execute(moveSelection(h.current, "objects", span, 1, 0));
    const layer = findLayer(h.current, "objects")!;
    expect(instanceAt(layer, 0, 0)).toBeUndefined();
    expect(instanceAt(layer, 1, 0)?.assetId).toBe("floor");
  });

  it("mover un bloque de dos casillas conserva ambas", () => {
    const h = new History(fresh());
    h.execute(paintTiles(h.current, "objects", [{ x: 0, y: 0 }, { x: 1, y: 0 }], floor));
    const span = normalizeRect({ x: 0, y: 0 }, { x: 1, y: 0 });
    h.execute(moveSelection(h.current, "objects", span, 0, 2));
    const layer = findLayer(h.current, "objects")!;
    expect(layer.instances).toHaveLength(2);
    expect(instanceAt(layer, 0, 2)).toBeDefined();
    expect(instanceAt(layer, 1, 2)).toBeDefined();
  });
});

describe("serialización", () => {
  it("un escenario sobrevive a serializar y leer", () => {
    const h = new History(fresh());
    h.execute(paintTiles(h.current, "floor", [{ x: 1, y: 1 }], floor));
    const restored = parseScenario(serializeScenario(h.current));
    expect(restored).toEqual(h.current);
  });

  it("rechaza formatos no soportados", () => {
    expect(() => parseScenario(JSON.stringify({ format: 99, id: "x", name: "y", layers: [] }))).toThrow();
  });
});
