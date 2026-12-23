import { VIDEOS, INSERTOS } from "./inicial.js";

const CANAL = "oqhWM-nuGb88vd2MBEcsEA"; // ID del canal sin el prefijo "UC"
const CLAVE = "contenido";
const ENTIDADES = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", apos: "'" };

export function leerFeed(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => {
    const campo = (t) => (e.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))?.[1] ?? "").replace(/&(#?\w+);/g, (m, c) => ENTIDADES[c] ?? m);
    return { id: campo("yt:videoId"), titulo: campo("title"), fecha: campo("published") };
  }).filter((v) => /^[\w-]{11}$/.test(v.id));
}

async function feed(prefijo) {
  const r = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${prefijo}${CANAL}`, { signal: AbortSignal.timeout(8000) });
  if (r.status === 404 && prefijo === "UULV") return []; // sin transmisiones
  if (!r.ok) throw new Error(`YouTube ${prefijo}: ${r.status}`);
  return leerFeed(await r.text());
}

// El feed trae como máximo 15 videos: si viene lleno, se conservan los anteriores.
export function unirVideos(nuevos, previos, lleno) {
  const mapa = new Map((lleno ? previos : []).filter((v) => v.fecha).map((v) => [v.id, v]));
  for (const v of nuevos) mapa.set(v.id, v);
  return [...mapa.values()].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 60);
}

async function traerVideos(previos) {
  const [subidos, envivo] = await Promise.all([feed("UULF"), feed("UULV")]);
  // Las lecturas bíblicas en vivo de 2021 ya aparecen agrupadas en listas.
  const vivos = envivo.filter((v) => v.fecha >= "2022");
  if (!subidos.length) throw new Error("YouTube: feed vacío");
  return unirVideos([...subidos, ...vivos], previos, subidos.length >= 15 || vivos.length >= 15);
}

export function leerPublicaciones(posts) {
  return posts.flatMap((p) => {
    const linea = (p.message ?? "").split("\n").map((s) => s.trim()).find(Boolean) ?? "";
    const titulo = linea.length > 90 ? `${linea.slice(0, 87).trimEnd()}…` : linea || "Fotos de la iglesia";
    const fotos = (p.attachments?.data ?? [])
      .flatMap((a) => (a.subattachments?.data?.length ? a.subattachments.data : [a]))
      .filter((a) => a.media_type === "photo" && a.media?.image?.src)
      .map((a) => ({ src: a.media.image.src, alt: titulo, enlace: a.target?.url ?? p.permalink_url }));
    return fotos.length ? [{ titulo, fecha: p.created_time, fotos }] : [];
  }).slice(0, 12);
}

async function traerAlbumes(env) {
  if (!env.FB_PAGE_TOKEN) return [];
  const campos = "message,created_time,permalink_url,attachments{media_type,media,target,subattachments.limit(50){media_type,media,target}}";
  const r = await fetch(`https://graph.facebook.com/${env.FB_GRAPH_VERSION}/me/posts?limit=50&fields=${encodeURIComponent(campos)}`, {
    headers: { Authorization: `Bearer ${env.FB_PAGE_TOKEN}` }, signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw new Error(`Facebook: ${r.status}`);
  return leerPublicaciones((await r.json()).data ?? []);
}

async function actualizar(env, previo) {
  const base = previo ?? { videos: VIDEOS, albumes: [] };
  const [v, a] = await Promise.allSettled([traerVideos(base.videos), traerAlbumes(env)]);
  for (const x of [v, a]) if (x.status === "rejected") console.error(JSON.stringify({ evento: "actualizacion_fallida", error: String(x.reason) }));
  const nuevo = {
    videos: v.status === "fulfilled" ? v.value : base.videos,
    albumes: a.status === "fulfilled" ? a.value : base.albumes,
  };
  if (JSON.stringify(nuevo) !== JSON.stringify(previo)) await env.CONTENIDO.put(CLAVE, JSON.stringify(nuevo));
  return nuevo;
}

export default {
  async fetch(request, env) {
    if (new URL(request.url).pathname !== "/api/contenido") return new Response("No encontrado", { status: 404 });
    const datos = (await env.CONTENIDO.get(CLAVE, "json")) ?? (await actualizar(env, null));
    return Response.json({ ...datos, insertos: INSERTOS }, { headers: { "Cache-Control": "public, max-age=300" } });
  },
  async scheduled(_evento, env) {
    await actualizar(env, await env.CONTENIDO.get(CLAVE, "json"));
  },
};
