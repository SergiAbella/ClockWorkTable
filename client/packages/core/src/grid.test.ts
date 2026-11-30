import { describe, expect, it } from "vitest";
import { BLOCK_SIZE, TILE_SIZE, blocksInRect, tileToBlock, worldToTile } from "./grid.js";

describe("worldToTile", () => {
  it("convierte píxeles de mundo en casillas", () => {
    expect(worldToTile(0, 0)).toEqual({ x: 0, y: 0 });
    expect(worldToTile(TILE_SIZE - 1, TILE_SIZE)).toEqual({ x: 0, y: 1 });
  });

  it("redondea hacia abajo también con coordenadas negativas", () => {
    expect(worldToTile(-1, -TILE_SIZE)).toEqual({ x: -1, y: -1 });
  });
});

describe("tileToBlock", () => {
  it("agrupa casillas en bloques de 32x32", () => {
    expect(tileToBlock({ x: 0, y: 0 })).toEqual({ bx: 0, by: 0 });
    expect(tileToBlock({ x: BLOCK_SIZE - 1, y: BLOCK_SIZE - 1 })).toEqual({ bx: 0, by: 0 });
    expect(tileToBlock({ x: BLOCK_SIZE, y: 0 })).toEqual({ bx: 1, by: 0 });
  });

  it("funciona con coordenadas negativas", () => {
    expect(tileToBlock({ x: -1, y: -BLOCK_SIZE })).toEqual({ bx: -1, by: -1 });
  });
});

describe("blocksInRect", () => {
  it("devuelve vacío para un rectángulo sin área", () => {
    expect(blocksInRect({ minX: 5, minY: 5, maxX: 5, maxY: 10 })).toEqual([]);
  });

  it("devuelve un único bloque cuando el rectángulo cabe en él", () => {
    expect(blocksInRect({ minX: 0, minY: 0, maxX: 10, maxY: 10 })).toEqual([{ bx: 0, by: 0 }]);
  });

  it("cubre varios bloques al cruzar una frontera", () => {
    const blocks = blocksInRect({ minX: 30, minY: 0, maxX: 34, maxY: 1 });
    expect(blocks).toEqual([
      { bx: 0, by: 0 },
      { bx: 1, by: 0 },
    ]);
  });

  it("no incluye el bloque siguiente cuando maxX cae justo en la frontera", () => {
    const blocks = blocksInRect({ minX: 0, minY: 0, maxX: BLOCK_SIZE, maxY: BLOCK_SIZE });
    expect(blocks).toEqual([{ bx: 0, by: 0 }]);
  });
});
