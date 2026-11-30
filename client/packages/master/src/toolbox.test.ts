import { describe, expect, it } from "vitest";
import {
  BUILTIN_ASSETS,
  History,
  createEmptyScenario,
  findAsset,
  findLayer,
  updateInstance,
  type AssetDef,
} from "@ctt/core";
import { gestureCommand, lineCells, type ToolContext } from "./toolbox.js";

const asset = (id: string): AssetDef => findAsset(BUILTIN_ASSETS, id) as AssetDef;

function ctx(): ToolContext {
  return {
    scenario: createEmptyScenario("s", "t"),
    layerId: "floor",
    wallLayerId: "walls",
    floorLayerId: "floor",
    asset: asset("floor"),
    wallAsset: asset("wall"),
    floorAsset: asset("floor"),
    doorAsset: asset("door"),
  };
}

describe("lineCells", () => {
  it("incluye ambos extremos en una recta horizontal", () => {
    expect(lineCells({ x: 0, y: 0 }, { x: 3, y: 0 })).toHaveLength(4);
  });

  it("cubre una diagonal sin huecos", () => {
    const cells = lineCells({ x: 0, y: 0 }, { x: 3, y: 3 });
    expect(cells).toHaveLength(4);
    expect(cells[3]).toEqual({ x: 3, y: 3 });
  });

  it("un punto da una sola casilla", () => {
    expect(lineCells({ x: 2, y: 2 }, { x: 2, y: 2 })).toEqual([{ x: 2, y: 2 }]);
  });
});

describe("gestureCommand", () => {
  it("el pincel pinta a lo largo del arrastre", () => {
    const cmd = gestureCommand("brush", ctx(), { x: 0, y: 0 }, { x: 2, y: 0 });
    expect(cmd.changes).toHaveLength(3);
  });

  it("la herramienta sala crea suelo y muros en una sola acción deshacible", () => {
    const c = ctx();
    const h = new History(c.scenario);
    h.execute(gestureCommand("room", c, { x: 0, y: 0 }, { x: 5, y: 4 }));
    expect(findLayer(h.current, "floor")!.instances.length).toBe(4 * 3);
    h.undo();
    expect(findLayer(h.current, "walls")!.instances.length).toBe(0);
  });

  it("la selección mueve lo seleccionado por el desplazamiento del arrastre", () => {
    const c = ctx();
    const h = new History(c.scenario);
    h.execute(gestureCommand("brush", { ...c, layerId: "objects" }, { x: 0, y: 0 }, { x: 0, y: 0 }));
    const cmd = gestureCommand(
      "select",
      { ...c, layerId: "objects", scenario: h.current },
      { x: 0, y: 0 },
      { x: 3, y: 1 },
      { selection: { x0: 0, y0: 0, x1: 0, y1: 0 } },
    );
    h.execute(cmd);
    const layer = findLayer(h.current, "objects")!;
    expect(layer.instances).toHaveLength(1);
    expect(layer.instances[0]).toMatchObject({ x: 3, y: 1 });
  });

  it("el inspector cambia el estado de una puerta y se puede deshacer", () => {
    const c = ctx();
    const h = new History(c.scenario);
    h.execute(gestureCommand("wall", { ...c, layerId: "walls", asset: asset("door") }, { x: 0, y: 0 }, { x: 0, y: 0 }));
    const door = findLayer(h.current, "walls")!.instances[0]!;
    h.execute(updateInstance("walls", door, { state: "abierta" }));
    expect(findLayer(h.current, "walls")!.instances[0]!.state).toBe("abierta");
    h.undo();
    expect(findLayer(h.current, "walls")!.instances[0]!.state).toBe("cerrada");
  });
});
