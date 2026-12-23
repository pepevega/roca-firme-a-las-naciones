const PAGINA = "https://www.facebook.com/profile.php?id=100064447491493";
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos);
  return n;
};
const fecha = (f) => new Date(f).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" });

// Lecturas de la Biblia, en orden bíblico.
const LISTAS = [
  ["Pentateuco", 19, "PL6k-O7iJa09OfLKfX9mYgWlnDS3Dab90M"],
  ["Libros históricos", 25, "PL6k-O7iJa09P_jXuAlyEeENVnd9N0YASE"],
  ["Libros poéticos", 12, "PL6k-O7iJa09OQOtIXpIWykIeDcVtzhU9v"],
  ["Profetas mayores", 17, "PL6k-O7iJa09OBvUqcP9MhggX8Pu-AZYQH"],
  ["Profetas menores", 4, "PL6k-O7iJa09M4q3cRT8qcvl_ljmdpEQUK"],
  ["Evangelios", 11, "PL6k-O7iJa09PDAOpAaJl-CzHMsf0uhvYp"],
  ["Hechos", 4, "PL6k-O7iJa09PUI_Vw4LErxzNkAkf_rRKp"],
  ["Epístolas paulinas", 8, "PL6k-O7iJa09PkTC8NWc7p3h3YECI8AwB-"],
  ["Epístolas generales", 4, "PL6k-O7iJa09MdE6LLBndIoyrIv_3BC3-m"],
  ["Apocalipsis", 2, "PL6k-O7iJa09Nb7qvMFk_uMHyyWmdBw8gN"],
];
$("#listas").append(...LISTAS.map(([nombre, n, id]) =>
  el("li", {}, el("a", { href: `https://www.youtube.com/playlist?list=${id}` }, nombre, el("span", { textContent: `${n} videos` })))));

function pintarVideos(videos) {
  $("#lista-videos").replaceChildren(...videos.slice(0, 13).map((v, i) => {
    const chica = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
    const img = el("img", { alt: "", loading: i ? "lazy" : "eager", src: i ? chica : `https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg` });
    // YouTube entrega una imagen gris de 120 px cuando no hay versión grande.
    if (!i) {
      img.onload = () => { if (img.naturalWidth <= 120) img.src = chica; };
      img.onerror = () => { img.onerror = null; img.src = chica; };
    }
    const a = el("a", { className: "video", href: `https://www.youtube.com/watch?v=${v.id}`, target: "_blank", rel: "noopener" },
      el("span", { className: "marco" }, img), el("strong", { textContent: v.titulo }));
    if (v.fecha) a.append(el("small", { textContent: fecha(v.fecha) }));
    return a;
  }));
}

let fotos = [], actual = 0;
const visor = $("#visor");
function mostrar(i) {
  actual = (i + fotos.length) % fotos.length;
  const img = visor.querySelector("img");
  img.src = fotos[actual].src;
  img.alt = fotos[actual].alt;
  visor.querySelector("a").href = fotos[actual].enlace;
  if (!visor.open) visor.showModal();
}
visor.onclick = (e) => {
  if (e.target === visor || "cerrar" in e.target.dataset) visor.close();
  else if (e.target.dataset.paso) mostrar(actual + Number(e.target.dataset.paso));
};
visor.onkeydown = (e) => {
  if (e.key === "ArrowLeft") mostrar(actual - 1);
  if (e.key === "ArrowRight") mostrar(actual + 1);
};

function pintarAlbumes(albumes) {
  $("#albumes").replaceChildren(...albumes.map((a) => {
    const botones = a.fotos.map((f, i) => el("button", {
      hidden: i > 7, ariaLabel: `Ampliar foto ${i + 1}: ${f.alt}`, onclick: () => { fotos = a.fotos; mostrar(i); },
    }, el("img", { src: f.src, alt: "", loading: "lazy" })));
    const seccion = el("article", { className: "album" },
      el("header", {}, el("h3", { textContent: a.titulo }), el("time", { dateTime: a.fecha, textContent: fecha(a.fecha) })),
      el("div", { className: "rejilla" }, ...botones));
    if (botones.length > 8) seccion.append(el("button", {
      className: "mas", textContent: `Ver las ${botones.length} fotos`,
      onclick() { botones.forEach((b) => (b.hidden = false)); this.remove(); },
    }));
    return seccion;
  }));
}

// Sin conexión con la API de Facebook se usan los insertos oficiales de cada publicación.
function pintarInsertos(insertos) {
  const caja = el("div", { className: "insertos" });
  $("#albumes").replaceChildren(caja);
  const ancho = Math.min(500, Math.floor(innerWidth > 640 ? (caja.clientWidth - 26) / 2 : caja.clientWidth));
  caja.append(...insertos.map((p) => {
    const f = el("iframe", { title: p.titulo, loading: "lazy", src: `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(`https://www.facebook.com/photo.php?fbid=${p.foto}`)}&show_text=true&width=${ancho}&locale=es_LA` });
    f.style.maxWidth = `${ancho}px`;
    f.style.height = `${Math.round(ancho * p.proporcion + p.extra)}px`;
    return f;
  }));
}

const muro = $("#muro");
muro.src = `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(PAGINA)}&tabs=timeline&width=${Math.max(180, Math.min(500, muro.clientWidth))}&height=640&small_header=true&adapt_container_width=true&hide_cover=true&locale=es_LA`;

try {
  const r = await fetch("/api/contenido");
  if (!r.ok) throw new Error(r.status);
  const { videos, albumes, insertos } = await r.json();
  pintarVideos(videos);
  albumes.length ? pintarAlbumes(albumes) : pintarInsertos(insertos);
} catch {
  $("#lista-videos").append(el("p", {}, "No se pudieron cargar los videos. ", el("a", { href: "https://www.youtube.com/@rocafirmealasnaciones5311", textContent: "Míralos en YouTube" })));
}
