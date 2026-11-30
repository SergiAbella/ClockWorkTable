/** Tipos de propiedad configurable que puede declarar una definición de asset. */
export type PropType = "number" | "text" | "boolean" | "choice";

export interface PropDef {
  readonly key: string;
  readonly label: string;
  readonly type: PropType;
  readonly defaultValue: string | number | boolean;
  /** Solo para type "choice". */
  readonly options?: readonly string[];
}

/**
 * Definición de asset: declara su aspecto de marcador, su tamaño y sus propiedades.
 * El inspector del constructor se genera a partir de `props`, sin programar interfaz nueva.
 * Los marcadores son formas y colores generados por código (el kit de assets llega más adelante).
 */
export interface AssetDef {
  readonly id: string;
  readonly name: string;
  readonly layer: LayerKind;
  /** Color de relleno del marcador. */
  readonly color: number;
  readonly props: readonly PropDef[];
  /** Estados posibles (p. ej. puerta: abierta/cerrada/bloqueada). Vacío si no tiene estados. */
  readonly states: readonly string[];
  readonly defaultState: string | null;
  /** Etiquetas que el instancia hereda por defecto (p. ej. "pesado"). */
  readonly tags: readonly string[];
}

export type LayerKind = "floor" | "walls" | "objects" | "tokens" | "master";

const material: PropDef = {
  key: "material",
  label: "Material",
  type: "choice",
  defaultValue: "piedra",
  options: ["piedra", "madera", "hierro"],
};

export const BUILTIN_ASSETS: readonly AssetDef[] = [
  {
    id: "floor",
    name: "Suelo",
    layer: "floor",
    color: 0x6b6557,
    props: [material],
    states: [],
    defaultState: null,
    tags: [],
  },
  {
    id: "wall",
    name: "Muro",
    layer: "walls",
    color: 0x2e2a25,
    props: [material],
    states: [],
    defaultState: null,
    tags: [],
  },
  {
    id: "door",
    name: "Puerta",
    layer: "walls",
    color: 0x8a5a2b,
    props: [
      { key: "color", label: "Color", type: "text", defaultValue: "hierro" },
      material,
    ],
    states: ["abierta", "cerrada", "bloqueada"],
    defaultState: "cerrada",
    tags: [],
  },
  {
    id: "plate",
    name: "Placa de presión",
    layer: "floor",
    color: 0x9c8d3b,
    props: [],
    states: [],
    defaultState: null,
    tags: [],
  },
  {
    id: "heavy-block",
    name: "Bloque pesado",
    layer: "objects",
    color: 0x5b5f6e,
    props: [],
    states: [],
    defaultState: null,
    tags: ["pesado"],
  },
];

export function findAsset(assets: readonly AssetDef[], id: string): AssetDef | undefined {
  return assets.find((a) => a.id === id);
}
