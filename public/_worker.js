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

// La dirección anterior lleva a la nueva. Los datos y las fotos se siguen
// respondiendo ahí para no romper páginas abiertas ni enlaces ya compartidos.
const DIRECCION = "https://rocafirmealasnaciones.com";
export function redirigir(url) {
  if (url.hostname !== "rocafirmealasnaciones.pages.dev" || /^\/(api|fotos)\//.test(url.pathname)) return null;
  return new Response(null, { status: 301, headers: { Location: DIRECCION + url.pathname + url.search, "Cache-Control": "public, max-age=3600" } });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const { pathname } = url;
    const nueva = redirigir(url);
    if (nueva) return nueva;
    if (pathname === "/api/agenda") return agenda(request, env.AGENDA);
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

/* Eventos y notas: todos pueden leer; para escribir se necesita el código. */
const ESPERA = 15 * 60 * 1000;
const INTENTOS = 8;
const recorta = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const json = (datos, status = 200) => Response.json(datos, { status, headers: { "Cache-Control": "no-store" } });

export async function cifrar(sal, codigo) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${sal}:${codigo}`));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function iguales(a, b) {
  let d = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

// Devuelve null si el código es correcto, o la respuesta de error.
async function rechazar(request, db) {
  const ip = request.headers.get("CF-Connecting-IP") ?? "local";
  const ahora = Date.now();
  const { n } = await db.prepare("SELECT COUNT(*) AS n FROM intentos WHERE ip = ? AND momento > ?").bind(ip, ahora - ESPERA).first();
  if (n >= INTENTOS) return json({ error: "Demasiados intentos. Espera 15 minutos." }, 429);
  let codigo = "";
  try { codigo = decodeURIComponent(request.headers.get("X-Codigo") ?? ""); } catch {}
  const fila = await db.prepare("SELECT sal, hash FROM codigo WHERE id = 1").first();
  if (fila && codigo && iguales(fila.hash, await cifrar(fila.sal, codigo))) return null;
  await db.prepare("DELETE FROM intentos WHERE momento <= ?").bind(ahora - ESPERA).run();
  await db.prepare("INSERT INTO intentos (ip, momento) VALUES (?, ?)").bind(ip, ahora).run();
  return json({ error: "El código no es correcto." }, 401);
}

async function listar(db) {
  const eventos = await db.prepare("SELECT id, titulo, fecha, hora, lugar, detalle FROM eventos WHERE fecha >= date('now', '-90 days') ORDER BY fecha, hora LIMIT 300").all();
  const notas = await db.prepare("SELECT id, titulo, texto, creada FROM notas ORDER BY id DESC LIMIT 60").all();
  return json({ eventos: eventos.results, notas: notas.results });
}

const fechaValida = (f) => /^\d{4}-\d{2}-\d{2}$/.test(f) && !Number.isNaN(Date.parse(f)) && new Date(f).toISOString().startsWith(f);

export async function agenda(request, db) {
  if (request.method === "GET") return listar(db);
  if (request.method !== "POST") return json({ error: "Método no permitido." }, 405);
  if (Number(request.headers.get("Content-Length") ?? 0) > 20000) return json({ error: "El texto es demasiado largo." }, 413);
  const error = await rechazar(request, db);
  if (error) return error;
  const d = await request.json().catch(() => null);
  if (!d || typeof d !== "object") return json({ error: "Datos no válidos." }, 400);
  const id = Number.isInteger(d.id) ? d.id : null;
  const titulo = recorta(d.titulo, 100);
  if (d.accion === "evento") {
    const hora = recorta(d.hora, 5);
    if (!titulo) return json({ error: "Escribe el nombre del evento." }, 400);
    if (!fechaValida(d.fecha)) return json({ error: "Elige una fecha válida." }, 400);
    if (hora && !/^([01]\d|2[0-3]):[0-5]\d$/.test(hora)) return json({ error: "Elige una hora válida." }, 400);
    const v = [titulo, d.fecha, hora, recorta(d.lugar, 120), recorta(d.detalle, 1000)];
    if (id) await db.prepare("UPDATE eventos SET titulo = ?, fecha = ?, hora = ?, lugar = ?, detalle = ? WHERE id = ?").bind(...v, id).run();
    else await db.prepare("INSERT INTO eventos (titulo, fecha, hora, lugar, detalle) VALUES (?, ?, ?, ?, ?)").bind(...v).run();
  } else if (d.accion === "nota") {
    const texto = recorta(d.texto, 4000);
    if (!titulo || !texto) return json({ error: "Escribe el título y la nota." }, 400);
    const creada = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format();
    if (id) await db.prepare("UPDATE notas SET titulo = ?, texto = ? WHERE id = ?").bind(titulo, texto, id).run();
    else await db.prepare("INSERT INTO notas (titulo, texto, creada) VALUES (?, ?, ?)").bind(titulo, texto, creada).run();
  } else if (d.accion === "borrar-evento" && id) {
    await db.prepare("DELETE FROM eventos WHERE id = ?").bind(id).run();
  } else if (d.accion === "borrar-nota" && id) {
    await db.prepare("DELETE FROM notas WHERE id = ?").bind(id).run();
  } else if (d.accion === "codigo") {
    if (typeof d.nuevo !== "string" || d.nuevo.length < 8 || d.nuevo.length > 64) return json({ error: "El código debe tener entre 8 y 64 caracteres." }, 400);
    const sal = crypto.randomUUID();
    await db.prepare("UPDATE codigo SET sal = ?, hash = ? WHERE id = 1").bind(sal, await cifrar(sal, d.nuevo)).run();
  } else if (d.accion !== "entrar") {
    return json({ error: "Datos no válidos." }, 400);
  }
  return listar(db);
}
