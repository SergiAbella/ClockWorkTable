import type { Instance, Scenario } from "./scenario.js";
import { findLayer } from "./scenario.js";

/** Cambio de una casilla en una capa: estado anterior y nuevo (null = vacía). */
export interface TileChange {
  readonly layerId: string;
  readonly x: number;
  readonly y: number;
  readonly before: Instance | null;
  readonly after: Instance | null;
}

/**
 * Único camino para modificar un escenario. Un comando es una lista de cambios de casilla;
 * su inverso intercambia antes y después, lo que da deshacer/rehacer gratis.
 */
export interface Command {
  readonly label: string;
  readonly changes: readonly TileChange[];
}

export function invertCommand(cmd: Command): Command {
  return {
    label: cmd.label,
    changes: cmd.changes.map((c) => ({ ...c, before: c.after, after: c.before })),
  };
}

/** Aplica un comando y devuelve un escenario nuevo; el original no se modifica. */
export function applyCommand(scenario: Scenario, cmd: Command): Scenario {
  let result = scenario;
  for (const change of cmd.changes) {
    result = applyChange(result, change);
  }
  return result;
}

function applyChange(scenario: Scenario, change: TileChange): Scenario {
  const layer = findLayer(scenario, change.layerId);
  if (!layer) throw new Error(`Capa no encontrada: ${change.layerId}`);
  const rest = layer.instances.filter((i) => !(i.x === change.x && i.y === change.y));
  const next = change.after ? [...rest, change.after] : rest;
  return {
    ...scenario,
    layers: scenario.layers.map((l) => (l.id === change.layerId ? { ...l, instances: next } : l)),
  };
}

/** Pila de deshacer/rehacer con historial ilimitado. */
export class History {
  private undoStack: Command[] = [];
  private redoStack: Command[] = [];

  constructor(private scenario: Scenario) {}

  get current(): Scenario {
    return this.scenario;
  }

  /** Sustituye el escenario y borra el historial (p. ej. al cargar un archivo). */
  reset(scenario: Scenario): void {
    this.scenario = scenario;
    this.undoStack = [];
    this.redoStack = [];
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /** Ejecuta un comando y lo añade al historial. Los comandos vacíos se ignoran. */
  execute(cmd: Command): void {
    if (cmd.changes.length === 0) return;
    this.scenario = applyCommand(this.scenario, cmd);
    this.undoStack.push(cmd);
    this.redoStack = [];
  }

  undo(): void {
    const cmd = this.undoStack.pop();
    if (!cmd) return;
    this.scenario = applyCommand(this.scenario, invertCommand(cmd));
    this.redoStack.push(cmd);
  }

  redo(): void {
    const cmd = this.redoStack.pop();
    if (!cmd) return;
    this.scenario = applyCommand(this.scenario, cmd);
    this.undoStack.push(cmd);
  }
}
