import test from "node:test";
import assert from "node:assert/strict";
import { leerFeed, unirVideos, leerPublicaciones } from "../src/index.js";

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
