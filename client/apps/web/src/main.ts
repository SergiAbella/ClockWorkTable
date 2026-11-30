import { BUILTIN_ASSETS, createEmptyScenario, type Scenario } from "@ctt/core";
import { Board } from "@ctt/render";
import { Editor, MasterPanel, ScenarioApi } from "@ctt/master";

const host = document.getElementById("board");
if (!host) throw new Error("Falta el contenedor #board en index.html");

const api = new ScenarioApi();
const DEFAULT_ID = "prototipo";

async function loadOrCreate(id: string): Promise<Scenario> {
  try {
    return await api.load(id);
  } catch {
    return createEmptyScenario(id, "Escenario de prueba");
  }
}

const board = await Board.create(host);

let panel: MasterPanel | undefined;
const editor = new Editor(board, { assets: BUILTIN_ASSETS, onChange: () => panel?.render() }, await loadOrCreate(DEFAULT_ID));
editor.attach();

panel = new MasterPanel(document.body, editor, BUILTIN_ASSETS, {
  save: () => {
    api
      .save(editor.scenario)
      .then(() => panel?.setMessage(`Guardado “${editor.scenario.name}”`))
      .catch((err: unknown) => panel?.setMessage(String(err)));
  },
  load: () => {
    const id = window.prompt("Identificador del escenario a cargar", editor.scenario.id);
    if (!id) return;
    api
      .load(id)
      .then((s) => {
        editor.load(s);
        panel?.setMessage(`Cargado “${s.name}”`);
      })
      .catch((err: unknown) => panel?.setMessage(String(err)));
  },
  newScenario: () => {
    const name = window.prompt("Nombre del nuevo escenario", "Nuevo escenario");
    if (!name) return;
    const id = `${Date.now()}`;
    editor.load(createEmptyScenario(id, name));
  },
});
panel.render();

window.addEventListener("resize", () => board.invalidate());
