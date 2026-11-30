import { Board } from "@ctt/render";

const host = document.getElementById("board");
if (!host) {
  throw new Error("Falta el contenedor #board en index.html");
}

void Board.create(host);
