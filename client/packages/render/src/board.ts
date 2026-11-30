import { Application, Container, Graphics } from "pixi.js";
import { TILE_SIZE } from "@ctt/core";
import {
  createCamera,
  panCamera,
  zoomCamera,
  visibleTileRect,
  type Camera,
} from "./camera.js";

/** Tablero cenital: cuadrícula infinita dibujada solo en la zona visible, con cámara de paneo y zoom. */
export class Board {
  private readonly app: Application;
  private readonly world = new Container();
  private readonly grid = new Graphics();
  private camera: Camera = createCamera();
  private dragging = false;
  private lastPointer = { x: 0, y: 0 };

  private constructor(app: Application) {
    this.app = app;
    this.world.addChild(this.grid);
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
    app.ticker.add(() => board.redraw());
    return board;
  }

  getCamera(): Camera {
    return this.camera;
  }

  setCamera(cam: Camera): void {
    this.camera = cam;
    this.applyCamera();
  }

  destroy(): void {
    this.app.destroy(true, { children: true });
  }

  private applyCamera(): void {
    this.world.scale.set(this.camera.zoom);
    this.world.position.set(-this.camera.x * this.camera.zoom, -this.camera.y * this.camera.zoom);
  }

  /** Redibuja la cuadrícula solo para las casillas visibles. */
  private redraw(): void {
    const { width, height } = this.app.renderer;
    const rect = visibleTileRect(this.camera, width / this.camera.zoom, height / this.camera.zoom);
    this.grid.clear();
    const x0 = rect.minX * TILE_SIZE;
    const x1 = rect.maxX * TILE_SIZE;
    const y0 = rect.minY * TILE_SIZE;
    const y1 = rect.maxY * TILE_SIZE;
    const lineWidth = 1 / this.camera.zoom;
    for (let x = rect.minX; x <= rect.maxX; x++) {
      this.grid.moveTo(x * TILE_SIZE, y0).lineTo(x * TILE_SIZE, y1);
    }
    for (let y = rect.minY; y <= rect.maxY; y++) {
      this.grid.moveTo(x0, y * TILE_SIZE).lineTo(x1, y * TILE_SIZE);
    }
    this.grid.stroke({ width: lineWidth, color: 0x3a3f4a });
  }

  private attachInput(): void {
    const canvas = this.app.canvas;
    canvas.addEventListener("pointerdown", (e) => {
      this.dragging = true;
      this.lastPointer = { x: e.offsetX, y: e.offsetY };
    });
    window.addEventListener("pointerup", () => (this.dragging = false));
    canvas.addEventListener("pointermove", (e) => {
      if (!this.dragging) return;
      const dx = e.offsetX - this.lastPointer.x;
      const dy = e.offsetY - this.lastPointer.y;
      this.lastPointer = { x: e.offsetX, y: e.offsetY };
      this.setCamera(panCamera(this.camera, dx, dy));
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
}
