import { parseScenario, serializeScenario, type Scenario } from "@ctt/core";

/**
 * Cliente de la API de escenarios. El servidor es la única fuente de verdad:
 * todo escenario se lee y se escribe a través de estas llamadas.
 */
export class ScenarioApi {
  constructor(private readonly baseUrl = "/api") {}

  async list(): Promise<{ id: string; name: string }[]> {
    const res = await fetch(`${this.baseUrl}/scenarios`);
    if (!res.ok) throw new Error(`No se pudo listar escenarios (${res.status})`);
    return (await res.json()) as { id: string; name: string }[];
  }

  async load(id: string): Promise<Scenario> {
    const res = await fetch(`${this.baseUrl}/scenarios/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error(`No se pudo cargar el escenario (${res.status})`);
    return parseScenario(await res.text());
  }

  async save(scenario: Scenario): Promise<void> {
    const res = await fetch(`${this.baseUrl}/scenarios/${encodeURIComponent(scenario.id)}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: serializeScenario(scenario),
    });
    if (!res.ok) throw new Error(`No se pudo guardar el escenario (${res.status})`);
  }
}
