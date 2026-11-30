import { Application, Container, Graphics } from "pixi.js";
import {
  TILE_SIZE,
  findAsset,
  type AssetDef,
  type Scenario,
} from "@ctt/core";
import {
  createCamera,
  panCamera,
  zoomCamera,
  visibleTileRect,
  type Camera,
} from "./camera.js";

/** Posición en casillas bajo el puntero, y modificadores de teclado. */
export interface TilePointerEvent {
  readonly x: number;
  readonly y: number;
  readonly shift: boolean;
  readonly ctrl: boolean;
  readonly alt: boolean;
}

export interface BoardHandlers {
  down?(e: TilePointerEvent): void;
  move?(e: TilePointerEvent): void;
  up?(e: TilePointerEvent): void;
}

/**
 * Tablero cenital: cuadrícula infinita y escenario dibujados solo en la zona visible.
 * Paneo: botón central o botón derecho. Zoom: rueda. Botón izquierdo: herramienta activa.
 */
export class Board {
  private readonly app: Application;
  private readonly world = new Container();
  private readonly grid = new Graphics();
  private readonly content = new Graphics();
  private camera: Camera = createCamera();
  private scenario: Scenario | null = null;
  private assets: readonly AssetDef[] = [];
  private handlers: BoardHandlers = {};
  private panning = false;
  private dirty = true;
  private lastPointer = { x: 0, y: 0 };

  private constructor(app: Application) {
    this.app = app;
    this.world.addChild(this.grid);
    this.world.addChild(this.content);
    this.app.stage.addChild(this.world);
  }

  /** Crea el tablero dentro de un contenedor DOM y lo deja listo para renderizar. */
  static async create(host: HTMLElement): Promise<Board> {
    const app = new Application();
    await app.init({
      resizeTo: host,
      background: 0x1b1d22,
      antialias: true,
      autoDensity: true,
      resolution: window.devicePixelRatio || 1,
    });
    host.appendChild(app.canvas);
    const board = new Board(app);
    board.attachInput();
    app.ticker.add(() => {
      if (board.dirty) {
        board.dirty = false;
        board.redraw();
      }
    });
    return board;
  }

  getCamera(): Camera {
    return this.camera;
  }

  setCamera(cam: Camera): void {
    this.camera = cam;
    this.world.scale.set(cam.zoom);
    this.world.position.set(-cam.x * cam.zoom, -cam.y * cam.zoom);
    this.dirty = true;
  }

  /** Define el escenario y los assets con que se dibujan sus instancias. */
  setScene(scenario: Scenario, assets: readonly AssetDef[]): void {
    this.scenario = scenario;
    this.assets = assets;
    this.dirty = true;
  }

  setHandlers(handlers: BoardHandlers): void {
    this.handlers = handlers;
  }

  /** Fuerza un redibujado en el siguiente fotograma. */
  invalidate(): void {
    this.dirty = true;
  }

  /** Convierte un punto de pantalla (relativo al canvas) en casilla. */
  screenToTile(screenX: number, screenY: number): { x: number; y: number } {
    const wx = this.camera.x + screenX / this.camera.zoom;
    const wy = this.camera.y + screenY / this.camera.zoom;
    return { x: Math.floor(wx / TILE_SIZE), y: Math.floor(wy / TILE_SIZE) };
  }

  destroy(): void {
    this.app.destroy(true, { children: true });
  }

  private redraw(): void {
    const { width, height } = this.app.renderer;
    const rect = visibleTileRect(this.camera, width / this.camera.zoom, height / this.camera.zoom);
    this.drawGrid(rect);
    this.drawScenario(rect);
  }

  private drawGrid(rect: ReturnType<typeof visibleTileRect>): void {
    this.grid.clear();
    const x0 = rect.minX * TILE_SIZE;
    const x1 = rect.maxX * TILE_SIZE;
    const y0 = rect.minY * TILE_SIZE;
    const y1 = rect.maxY * TILE_SIZE;
    for (let x = rect.minX; x <= rect.maxX; x++) {
      this.grid.moveTo(x * TILE_SIZE, y0).lineTo(x * TILE_SIZE, y1);
    }
    for (let y = rect.minY; y <= rect.maxY; y++) {
      this.grid.moveTo(x0, y * TILE_SIZE).lineTo(x1, y * TILE_SIZE);
    }
    this.grid.stroke({ width: 1 / this.camera.zoom, color: 0x3a3f4a });
  }

  /** Dibuja solo las instancias dentro de la zona visible. */
  private drawScenario(rect: ReturnType<typeof visibleTileRect>): void {
    this.content.clear();
    if (!this.scenario) return;
    const inset = 4;
    for (const layer of this.scenario.layers) {
      for (const inst of layer.instances) {
        if (inst.x < rect.minX || inst.x >= rect.maxX || inst.y < rect.minY || inst.y >= rect.maxY) {
          continue;
        }
        const def = findAsset(this.assets, inst.assetId);
        const color = def?.color ?? 0xff00ff;
        const open = inst.state === "abierta";
        this.content
          .rect(
            inst.x * TILE_SIZE + inset,
            inst.y * TILE_SIZE + inset,
            TILE_SIZE - inset * 2,
            TILE_SIZE - inset * 2,
          )
          .fill({ color, alpha: open ? 0.35 : 1 });
      }
    }
  }

  private attachInput(): void {
    const canvas = this.app.canvas;
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    canvas.addEventListener("pointerdown", (e) => {
      if (e.button === 1 || e.button === 2) {
        this.panning = true;
        this.lastPointer = { x: e.offsetX, y: e.offsetY };
        return;
      }
      if (e.button === 0) this.handlers.down?.(this.tileEvent(e));
    });
    window.addEventListener("pointerup", (e) => {
      this.panning = false;
      if (e.button === 0) {
        const rect = canvas.getBoundingClientRect();
        this.handlers.up?.(this.tileEvent(e, rect));
      }
    });
    canvas.addEventListener("pointermove", (e) => {
      if (this.panning) {
        const dx = e.offsetX - this.lastPointer.x;
        const dy = e.offsetY - this.lastPointer.y;
        this.lastPointer = { x: e.offsetX, y: e.offsetY };
        this.setCamera(panCamera(this.camera, dx, dy));
        return;
      }
      this.handlers.move?.(this.tileEvent(e));
    });
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.1 : 1 / 1.1;
        this.setCamera(zoomCamera(this.camera, factor, e.offsetX, e.offsetY));
      },
      { passive: false },
    );
  }

  private tileEvent(e: PointerEvent, rect?: DOMRect): TilePointerEvent {
    const sx = rect ? e.clientX - rect.left : e.offsetX;
    const sy = rect ? e.clientY - rect.top : e.offsetY;
    const t = this.screenToTile(sx, sy);
    return { x: t.x, y: t.y, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey };
  }
}
