// Imita la interfaz de D1 con SQLite en memoria.
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { cifrar } from "../public/_worker.js";

export async function baseDePrueba(codigo) {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../esquema.sql", import.meta.url), "utf8"));
  db.prepare("INSERT INTO codigo VALUES (1, 'sal', ?)").run(await cifrar("sal", codigo));
  const consulta = (sql, v = []) => ({
    bind: (...x) => consulta(sql, x),
    first: async () => db.prepare(sql).get(...v) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...v).map((r) => ({ ...r })) }),
    run: async () => db.prepare(sql).run(...v),
  });
  return { prepare: consulta };
}
