import test from "node:test";
import assert from "node:assert/strict";
import { leerFeed, unirVideos, leerPublicaciones, leerGaleria, redirigir } from "../public/_worker.js";

test("lee el feed de YouTube", () => {
  const xml = "<feed><title>Canal</title><entry><yt:videoId>FrhoUImREWU</yt:videoId><title>Fe &amp; vida</title><published>2026-12-22T00:00:00+00:00</published></entry></feed>";
  assert.deepEqual(leerFeed(xml), [{ id: "FrhoUImREWU", titulo: "Fe & vida", fecha: "2026-12-22T00:00:00+00:00" }]);
});
test("un feed lleno conserva los anteriores; uno corto los reemplaza", () => {
  const a = { id: "a", fecha: "2020" }, b = { id: "b", fecha: "2026" };
  assert.deepEqual(unirVideos([b], [a], true), [b, a]);
  assert.deepEqual(unirVideos([b], [a], false), [b]);
});
test("agrupa fotos por publicación y omite videos", () => {
  const foto = (s) => ({ media_type: "photo", media: { image: { src: s } }, target: { url: "u" } });
  const r = leerPublicaciones([
    { message: "Retiro\nmás", created_time: "2026", attachments: { data: [{ media_type: "album", subattachments: { data: [foto("1"), foto("2")] } }] } },
    { message: "En vivo", created_time: "2026", attachments: { data: [{ media_type: "video", media: { image: { src: "x" } } }] } },
    { created_time: "2026", attachments: { data: [foto("3")] } },
  ]);
  assert.deepEqual(r.map((x) => [x.titulo, x.fotos.length]), [["Retiro", 2], ["Fotos de la iglesia", 1]]);
});
test("responde con lo guardado y actualiza si ya venció", async () => {
  let tarea;
  const env = { CONTENIDO: { get: async () => ({ videos: [{ id: "x" }], albumes: [], revisado: 0 }), put: async () => {} } };
  globalThis.fetch = async () => new Response("", { status: 500 });
  const r = await (await import("../public/_worker.js")).default.fetch(new Request("https://x/api/contenido"), env, { waitUntil: (p) => (tarea = p) });
  assert.deepEqual((await r.json()).videos, [{ id: "x" }]);
  assert.deepEqual((await tarea).videos, [{ id: "x" }]);
});
test("la galería apunta a archivos que existen", async () => {
  const { readFile, access } = await import("node:fs/promises");
  const lista = JSON.parse(await readFile("fotos/galeria.json", "utf8"));
  for (const a of leerGaleria(lista)) for (const f of a.fotos) await access("." + f.src);
});
test("la dirección anterior lleva a la nueva, sin tocar datos, fotos ni el .com", () => {
  const ir = (u) => redirigir(new URL(u))?.headers.get("Location") ?? null;
  const v = "https://rocafirmealasnaciones.pages.dev", n = "https://rocafirmealasnaciones.com";
  assert.equal(ir(`${v}/`), `${n}/`);
  assert.equal(ir(`${v}/index.html?a=1`), `${n}/index.html?a=1`);
  assert.equal(ir(`${v}//otro.com`), `${n}//otro.com`);
  for (const u of [`${v}/api/agenda`, `${v}/fotos/compartir.jpg`, `${n}/`, "https://www.rocafirmealasnaciones.com/", "https://abc.rocafirmealasnaciones.pages.dev/"]) assert.equal(ir(u), null);
});
