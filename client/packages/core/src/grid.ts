/** Tamaño de una casilla en píxeles de mundo (unidad lógica del tablero). */
export const TILE_SIZE = 64;

/** Tamaño de un bloque del mapa infinito, en casillas. */
export const BLOCK_SIZE = 32;

/** Coordenada de casilla entera (columna x, fila y). */
export interface TileCoord {
  readonly x: number;
  readonly y: number;
}

/** Coordenada de bloque (bx, by) que contiene una casilla. */
export interface BlockCoord {
  readonly bx: number;
  readonly by: number;
}

/** Rectángulo de casillas, inclusivo en minX/minY y exclusivo en maxX/maxY. */
export interface TileRect {
  readonly minX: number;
  readonly minY: number;
  readonly maxX: number;
  readonly maxY: number;
}

/** Devuelve la casilla que contiene un punto del mundo (en píxeles). */
export function worldToTile(worldX: number, worldY: number): TileCoord {
  return { x: Math.floor(worldX / TILE_SIZE), y: Math.floor(worldY / TILE_SIZE) };
}

/** Devuelve el bloque que contiene una casilla. Funciona también con coordenadas negativas. */
export function tileToBlock(tile: TileCoord): BlockCoord {
  return { bx: Math.floor(tile.x / BLOCK_SIZE), by: Math.floor(tile.y / BLOCK_SIZE) };
}

/** Lista de bloques que cubren un rectángulo de casillas, en orden de fila y columna. */
export function blocksInRect(rect: TileRect): BlockCoord[] {
  const bx0 = Math.floor(rect.minX / BLOCK_SIZE);
  const by0 = Math.floor(rect.minY / BLOCK_SIZE);
  const bx1 = Math.floor((rect.maxX - 1) / BLOCK_SIZE);
  const by1 = Math.floor((rect.maxY - 1) / BLOCK_SIZE);
  const out: BlockCoord[] = [];
  if (rect.maxX <= rect.minX || rect.maxY <= rect.minY) return out;
  for (let by = by0; by <= by1; by++) {
    for (let bx = bx0; bx <= bx1; bx++) {
      out.push({ bx, by });
    }
  }
  return out;
}
