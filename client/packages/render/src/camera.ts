import { TILE_SIZE, type TileRect } from "@ctt/core";

/** Cámara 2D: desplazamiento (en píxeles de mundo) y zoom. Sin dependencias de Pixi para poder testearla. */
export interface Camera {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 4;

export function createCamera(): Camera {
  return { x: 0, y: 0, zoom: 1 };
}

/** Limita el zoom al rango permitido. */
export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom));
}

/** Desplaza la cámara en píxeles de pantalla. */
export function panCamera(cam: Camera, dxScreen: number, dyScreen: number): Camera {
  return { x: cam.x - dxScreen / cam.zoom, y: cam.y - dyScreen / cam.zoom, zoom: cam.zoom };
}

/**
 * Cambia el zoom manteniendo fijo el punto de pantalla indicado (zoom hacia el cursor).
 */
export function zoomCamera(
  cam: Camera,
  factor: number,
  anchorScreenX: number,
  anchorScreenY: number,
): Camera {
  const newZoom = clampZoom(cam.zoom * factor);
  const worldX = cam.x + anchorScreenX / cam.zoom;
  const worldY = cam.y + anchorScreenY / cam.zoom;
  return {
    x: worldX - anchorScreenX / newZoom,
    y: worldY - anchorScreenY / newZoom,
    zoom: newZoom,
  };
}

/** Rectángulo de casillas visible en una pantalla de viewWidth x viewHeight píxeles. */
export function visibleTileRect(cam: Camera, viewWidth: number, viewHeight: number): TileRect {
  const minX = Math.floor(cam.x / TILE_SIZE);
  const minY = Math.floor(cam.y / TILE_SIZE);
  const maxX = Math.ceil((cam.x + viewWidth / cam.zoom) / TILE_SIZE);
  const maxY = Math.ceil((cam.y + viewHeight / cam.zoom) / TILE_SIZE);
  return { minX, minY, maxX, maxY };
}
