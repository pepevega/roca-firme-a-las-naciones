// Contenido de respaldo: se usa si YouTube no responde.
const VIDEOS = [
  ["FrhoUImREWU", "Pastorela Roca firme a las Naciones 2026"],
  ["DqGguAiJKAQ", "Bienvenidos a Roca Firme a las Naciones"],
  ["UM9Gd9eRAE4", "Cuarto Aniversario Roca Firme a las Naciones."],
  ["QQcdqYGLpJw", "Bautismos del 26 de Junio 2021"],
  ["vRTXFkyOfe0", "Palabras del Apóstol Gilberto Herrara"],
  ["7UXeDSUNAVs", "Roca Firme a las Naciones Tercer Aniversario"],
].map(([id, titulo]) => ({ id, titulo }));

// Publicaciones destacadas de Facebook (alto = ancho * proporcion + extra).
const PUBLICACIONES = [
  { foto: "1603316508493250", titulo: "Intimidad en el matrimonio", proporcion: 0.84, extra: 215 },
  { foto: "1538795858278649", titulo: "Día de celebración", proporcion: 1, extra: 195 },
  { foto: "1507135551444680", titulo: "IX Aniversario", proporcion: 0.84, extra: 175 },
  { foto: "1507114328113469", titulo: "Convención Creciendo en Cristo 2026", proporcion: 1, extra: 175 },
  { foto: "1605669544924613", titulo: "Tiempo de alabanza", proporcion: 0.75, extra: 118 },
  { foto: "1592818089543092", titulo: "Te llevo en mis oraciones", proporcion: 0.57, extra: 100 },
  { foto: "1605670958257805", titulo: "Reunión de la iglesia", proporcion: 0.75, extra: 140 },
];

const CANAL = "oqhWM-nuGb88vd2MBEcsEA"; // ID del canal sin el prefijo "UC"
const REPO = "https://raw.githubusercontent.com/pepevega/roca-firme-a-las-naciones/main/fotos/";
const CLAVE = "contenido";
const VIGENCIA = 30 * 60 * 1000;
const VIGENCIA_SIN_FOTOS = 60 * 1000;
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
  // Las lecturas bíblicas en vivo de 2021 ya aparecen en el estante.
  const vivos = envivo.filter((v) => v.fecha >= "2022");
  if (!subidos.length) throw new Error("YouTube: feed vacío");
  return unirVideos([...subidos, ...vivos], previos, subidos.length >= 15 || vivos.length >= 15);
}

export function leerPublicaciones(posts) {
  return posts.flatMap((p) => {
    const linea = (p.message ?? "").split("\n").map((s) => s.trim()).find(Boolean) ?? "";
    const titulo = linea.length > 40 ? `${linea.slice(0, 38).trimEnd()}…` : linea || "Fotos de la iglesia";
    const fotos = (p.attachments?.data ?? [])
      .flatMap((a) => (a.subattachments?.data?.length ? a.subattachments.data : [a]))
      .filter((a) => a.media_type === "photo" && a.media?.image?.src)
      .map((a) => ({ src: a.media.image.src, alt: titulo, enlace: a.target?.url ?? p.permalink_url }));
    return fotos.length ? [{ titulo, fotos }] : [];
  }).slice(0, 12);
}

export function leerGaleria(lista) {
  return lista.map(({ titulo, enlace, fotos }) => ({ titulo, fotos: fotos.map((f) => ({ src: `/fotos/${f}`, alt: titulo, enlace })) }));
}

// Con token se leen las fotos de Facebook; sin él, la carpeta "fotos" del repositorio.
async function traerAlbumes(env) {
  if (!env.FB_PAGE_TOKEN) {
    const r = await fetch(`${REPO}galeria.json`, { signal: AbortSignal.timeout(8000) });
    if (r.status === 404) return []; // repositorio privado
    if (!r.ok) throw new Error(`GitHub: ${r.status}`);
    return leerGaleria(await r.json());
  }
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
    revisado: Date.now(),
  };
  const igual = previo && JSON.stringify([nuevo.videos, nuevo.albumes]) === JSON.stringify([previo.videos, previo.albumes]);
  if (!igual || nuevo.albumes.length) await env.CONTENIDO.put(CLAVE, JSON.stringify(nuevo));
  return nuevo;
}

async function foto(nombre) {
  if (!/^[\w-]+\.(jpg|webp)$/.test(nombre)) return new Response("No encontrado", { status: 404 });
  const r = await fetch(REPO + nombre, { cf: { cacheEverything: true, cacheTtlByStatus: { "200-299": 604800, "400-599": 0 } } });
  if (!r.ok) return new Response("No encontrado", { status: 404 });
  return new Response(r.body, { headers: { "Content-Type": nombre.endsWith("webp") ? "image/webp" : "image/jpeg", "Cache-Control": "public, max-age=604800" } });
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/fotos/")) return foto(pathname.slice(7));
    if (pathname !== "/api/contenido") return env.ASSETS.fetch(request);
    let datos = await env.CONTENIDO.get(CLAVE, "json");
    if (!datos) datos = await actualizar(env, null);
    // Se responde con lo guardado y se actualiza en segundo plano.
    else if (Date.now() - (datos.revisado ?? 0) > (datos.albumes.length ? VIGENCIA : VIGENCIA_SIN_FOTOS)) ctx.waitUntil(actualizar(env, datos));
    const { videos, albumes } = datos;
    return Response.json({ videos, albumes, publicaciones: PUBLICACIONES }, { headers: { "Cache-Control": "public, max-age=60" } });
  },
};
