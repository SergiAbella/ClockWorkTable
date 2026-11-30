import type { AssetDef, LayerKind } from "./assets.js";

/** Formato de documento. Subir al cambiar la estructura y añadir una migración en `migrate`. */
export const SCENARIO_FORMAT_VERSION = 1;

export type PropValue = string | number | boolean;

/** Instancia de un asset en una casilla: definición + posición + valores de propiedades + estado. */
export interface Instance {
  readonly assetId: string;
  readonly x: number;
  readonly y: number;
  readonly rotation: number;
  readonly props: Readonly<Record<string, PropValue>>;
  readonly state: string | null;
  readonly tags: readonly string[];
}

export interface Layer {
  readonly id: string;
  readonly name: string;
  readonly kind: LayerKind;
  readonly visibleToPlayers: boolean;
  readonly instances: readonly Instance[];
}

export interface Scenario {
  readonly format: typeof SCENARIO_FORMAT_VERSION;
  readonly id: string;
  readonly name: string;
  /** Tamaño de referencia en casillas; `maxSize` vacío = sin límite (mapa infinito). */
  readonly maxSize: { readonly width: number; readonly height: number } | null;
  readonly layers: readonly Layer[];
}

export function createEmptyScenario(id: string, name: string): Scenario {
  return {
    format: SCENARIO_FORMAT_VERSION,
    id,
    name,
    maxSize: null,
    layers: [
      { id: "floor", name: "Suelo", kind: "floor", visibleToPlayers: true, instances: [] },
      { id: "walls", name: "Muros y puertas", kind: "walls", visibleToPlayers: true, instances: [] },
      { id: "objects", name: "Objetos", kind: "objects", visibleToPlayers: true, instances: [] },
      { id: "master", name: "Capa del Master", kind: "master", visibleToPlayers: false, instances: [] },
    ],
  };
}

/** Crea una instancia con los valores por defecto que declara su definición. */
export function instantiate(def: AssetDef, x: number, y: number): Instance {
  const props: Record<string, PropValue> = {};
  for (const p of def.props) props[p.key] = p.defaultValue;
  return {
    assetId: def.id,
    x,
    y,
    rotation: 0,
    props,
    state: def.defaultState,
    tags: [...def.tags],
  };
}

/** Devuelve la instancia que ocupa una casilla en una capa, si existe. */
export function instanceAt(layer: Layer, x: number, y: number): Instance | undefined {
  return layer.instances.find((i) => i.x === x && i.y === y);
}

export function findLayer(scenario: Scenario, layerId: string): Layer | undefined {
  return scenario.layers.find((l) => l.id === layerId);
}

/** Serializa a JSON (formato versionado). */
export function serializeScenario(scenario: Scenario): string {
  return JSON.stringify(scenario, null, 2);
}

/** Lee JSON, migra desde versiones anteriores y valida la estructura mínima. */
export function parseScenario(json: string): Scenario {
  const raw: unknown = JSON.parse(json);
  const doc = migrate(raw);
  if (!isScenario(doc)) throw new Error("Documento de escenario no válido");
  return doc;
}

/** Migraciones de formato. Hoy solo existe la versión 1. */
export function migrate(raw: unknown): unknown {
  if (typeof raw !== "object" || raw === null) throw new Error("Documento vacío");
  const version = (raw as { format?: unknown }).format;
  if (version === SCENARIO_FORMAT_VERSION) return raw;
  throw new Error(`Versión de formato no soportada: ${String(version)}`);
}

function isScenario(v: unknown): v is Scenario {
  if (typeof v !== "object" || v === null) return false;
  const s = v as Partial<Scenario>;
  return typeof s.id === "string" && typeof s.name === "string" && Array.isArray(s.layers);
}
