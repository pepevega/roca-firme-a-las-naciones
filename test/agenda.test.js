import test from "node:test";
import assert from "node:assert/strict";
import { baseDePrueba } from "./base.js";
import { agenda } from "../public/_worker.js";

const pedir = async (db, cuerpo, codigo = "") => {
  const r = await agenda(new Request("https://x/api/agenda", cuerpo && { method: "POST", headers: { "X-Codigo": encodeURIComponent(codigo) }, body: JSON.stringify(cuerpo) }), db);
  return { estado: r.status, ...(await r.json()) };
};
const evento = { accion: "evento", titulo: "Retiro", fecha: "2099-01-10", hora: "18:00" };

test("sin código o con uno incorrecto no se escribe", async () => {
  const db = await baseDePrueba("clave-segura");
  assert.equal((await pedir(db, evento)).estado, 401);
  assert.equal((await pedir(db, evento, "otra")).estado, 401);
  assert.deepEqual((await pedir(db)).eventos, []);
});
test("agregar, editar y borrar eventos y notas", async () => {
  const db = await baseDePrueba("clave-segura");
  const { eventos: [e] } = await pedir(db, evento, "clave-segura");
  assert.equal(e.titulo, "Retiro");
  assert.equal((await pedir(db, { ...evento, id: e.id, titulo: "Campamento" }, "clave-segura")).eventos[0].titulo, "Campamento");
  assert.deepEqual((await pedir(db, { accion: "borrar-evento", id: e.id }, "clave-segura")).eventos, []);
  const { notas: [n] } = await pedir(db, { accion: "nota", titulo: "Aviso", texto: "Hola" }, "clave-segura");
  assert.equal(n.texto, "Hola");
  assert.deepEqual((await pedir(db, { accion: "borrar-nota", id: n.id }, "clave-segura")).notas, []);
});
test("rechaza fechas, horas y códigos no válidos", async () => {
  const db = await baseDePrueba("clave-segura");
  for (const malo of [{ fecha: "2026-02-30" }, { fecha: "x" }, { fecha: undefined }, { hora: "25:00" }, { titulo: " " }])
    assert.equal((await pedir(db, { ...evento, ...malo }, "clave-segura")).estado, 400);
  assert.equal((await pedir(db, { accion: "codigo", nuevo: "corto" }, "clave-segura")).estado, 400);
});
test("cambiar el código invalida el anterior", async () => {
  const db = await baseDePrueba("clave-segura");
  assert.equal((await pedir(db, { accion: "codigo", nuevo: "contraseña ñ" }, "clave-segura")).estado, 200);
  assert.equal((await pedir(db, evento, "clave-segura")).estado, 401);
  assert.equal((await pedir(db, evento, "contraseña ñ")).estado, 200);
});
test("bloquea después de 8 intentos, incluso con el código correcto", async () => {
  const db = await baseDePrueba("clave-segura");
  for (let i = 0; i < 8; i++) assert.equal((await pedir(db, evento, "mala")).estado, 401);
  assert.equal((await pedir(db, evento, "clave-segura")).estado, 429);
});
