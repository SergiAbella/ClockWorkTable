import { describe, expect, it } from "vitest";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  clampZoom,
  createCamera,
  panCamera,
  visibleTileRect,
  zoomCamera,
} from "./camera.js";

describe("panCamera", () => {
  it("arrastrar hacia la derecha mueve la vista hacia la izquierda en el mundo", () => {
    const cam = panCamera(createCamera(), 100, 0);
    expect(cam.x).toBe(-100);
    expect(cam.y).toBe(0);
  });

  it("tiene en cuenta el zoom al desplazar", () => {
    const cam = panCamera({ x: 0, y: 0, zoom: 2 }, 100, 0);
    expect(cam.x).toBe(-50);
  });
});

describe("zoomCamera", () => {
  it("mantiene fijo el punto de pantalla bajo el cursor", () => {
    const before = { x: 10, y: 20, zoom: 1 };
    const anchorX = 300;
    const anchorY = 200;
    const worldBefore = { x: before.x + anchorX / before.zoom, y: before.y + anchorY / before.zoom };
    const after = zoomCamera(before, 2, anchorX, anchorY);
    const worldAfter = { x: after.x + anchorX / after.zoom, y: after.y + anchorY / after.zoom };
    expect(after.zoom).toBe(2);
    expect(worldAfter.x).toBeCloseTo(worldBefore.x);
    expect(worldAfter.y).toBeCloseTo(worldBefore.y);
  });

  it("respeta los límites de zoom", () => {
    expect(zoomCamera(createCamera(), 1000, 0, 0).zoom).toBe(MAX_ZOOM);
    expect(zoomCamera(createCamera(), 0.0001, 0, 0).zoom).toBe(MIN_ZOOM);
  });
});

describe("clampZoom", () => {
  it("limita valores fuera de rango", () => {
    expect(clampZoom(0)).toBe(MIN_ZOOM);
    expect(clampZoom(99)).toBe(MAX_ZOOM);
    expect(clampZoom(1)).toBe(1);
  });
});

describe("visibleTileRect", () => {
  it("calcula las casillas visibles para la cámara inicial", () => {
    const rect = visibleTileRect(createCamera(), 640, 320);
    expect(rect).toEqual({ minX: 0, minY: 0, maxX: 10, maxY: 5 });
  });

  it("con zoom 2 se ven la mitad de casillas", () => {
    const rect = visibleTileRect({ x: 0, y: 0, zoom: 2 }, 640, 320);
    expect(rect).toEqual({ minX: 0, minY: 0, maxX: 5, maxY: 3 });
  });
});
