const PAGINA = "https://www.facebook.com/profile.php?id=100064447491493";
const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos);
  return n;
};
const fecha = (f) => new Date(f).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Mexico_City" });

// Lecturas de la Biblia: nombre, número de videos, lista, alto y color del libro.
const LIBROS = [
  ["Pentateuco", 19, "PL6k-O7iJa09OfLKfX9mYgWlnDS3Dab90M", 22, "#e0b640"],
  ["Libros históricos", 25, "PL6k-O7iJa09P_jXuAlyEeENVnd9N0YASE", 20, "#f1eee8"],
  ["Libros poéticos", 12, "PL6k-O7iJa09OQOtIXpIWykIeDcVtzhU9v", 23, "#8a5a0c"],
  ["Profetas mayores", 17, "PL6k-O7iJa09OBvUqcP9MhggX8Pu-AZYQH", 21, "#c8962a"],
  ["Profetas menores", 4, "PL6k-O7iJa09M4q3cRT8qcvl_ljmdpEQUK", 19, "#5a554f"],
  ["Evangelios", 11, "PL6k-O7iJa09PDAOpAaJl-CzHMsf0uhvYp", 23, "#e0b640"],
  ["Hechos", 4, "PL6k-O7iJa09PUI_Vw4LErxzNkAkf_rRKp", 20, "#f1eee8"],
  ["Epístolas paulinas", 8, "PL6k-O7iJa09PkTC8NWc7p3h3YECI8AwB-", 22, "#8a5a0c"],
  ["Epístolas generales", 4, "PL6k-O7iJa09MdE6LLBndIoyrIv_3BC3-m", 21, "#c8962a"],
  ["Apocalipsis", 2, "PL6k-O7iJa09Nb7qvMFk_uMHyyWmdBw8gN", 19, "#5a554f"],
];
const CLAROS = ["#e0b640", "#f1eee8", "#c8962a"];
$("#estante").append(...LIBROS.map(([nombre, n, id, alto, color]) => {
  const li = el("li", {}, el("a", { href: `https://www.youtube.com/playlist?list=${id}`, ariaLabel: `${nombre}, ${n} lecturas` }, nombre, el("span", { textContent: n })));
  li.style.cssText = `--n:${n};--alto:${alto}rem;--c:${color};--t:${CLAROS.includes(color) ? "#1d1c1b" : "#fff"}`;
  return li;
}));

function portadaVideo(v, grande) {
  const chica = `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`;
  const img = el("img", { alt: "", loading: grande ? "eager" : "lazy", src: grande ? `https://i.ytimg.com/vi/${v.id}/maxresdefault.jpg` : chica });
  // YouTube entrega una imagen gris de 120 px cuando no hay versión grande.
  if (grande) {
    img.onload = () => { if (img.naturalWidth <= 120) img.src = chica; };
    img.onerror = () => { img.onerror = null; img.src = chica; };
  }
  return img;
}

function pintarVideos(videos) {
  $("#lista-videos").replaceChildren(...videos.slice(0, 14).map((v, i) => {
    const a = el("a", { className: "video", href: `https://www.youtube.com/watch?v=${v.id}`, target: "_blank", rel: "noopener" },
      el("span", { className: "marco" }, portadaVideo(v, !i)), el("strong", { textContent: v.titulo }));
    if (v.fecha) a.append(el("small", { textContent: fecha(v.fecha) }));
    return a;
  }));
  const [v] = videos;
  const r = Object.assign($("#reciente"), { href: `https://www.youtube.com/watch?v=${v.id}`, hidden: false });
  r.replaceChildren(portadaVideo(v), el("span", {}, "Video más reciente", el("strong", { textContent: v.titulo })));
}

let visibles = [], actual = 0;
const visor = $("#visor");
function mostrar(i) {
  actual = (i + visibles.length) % visibles.length;
  const f = visibles[actual];
  Object.assign(visor.querySelector("img"), { src: f.src, alt: f.alt });
  visor.querySelector("a").href = f.enlace;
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

function pintarGaleria(albumes) {
  if (!albumes.length) return;
  $("#galeria").hidden = false;
  $("nav [href='#galeria']").hidden = false;
  // Se intercalan los eventos para que la vista general sea variada.
  const mezcla = [];
  for (let i = 0; albumes.some((a) => a.fotos[i]); i++) for (const a of albumes) if (a.fotos[i]) mezcla.push(a.fotos[i]);
  const pintar = (fotos, tope) => {
    visibles = fotos;
    $("#fotos").replaceChildren(...fotos.slice(0, tope).map((f, i) =>
      el("button", { ariaLabel: `Ampliar foto ${i + 1}: ${f.alt}`, onclick: () => mostrar(i) }, el("img", { src: f.src, alt: "", loading: "lazy" }))));
    $("#mas").hidden = fotos.length <= tope;
    $("#mas").onclick = () => pintar(fotos, tope + 24);
  };
  const opciones = [["Todas", mezcla], ...albumes.map((a) => [a.titulo, a.fotos])];
  $("#filtros").replaceChildren(...opciones.map(([nombre, fotos], i) => el("button", {
    textContent: nombre, ariaPressed: String(!i),
    onclick(e) {
      for (const b of $("#filtros").children) b.ariaPressed = String(b === e.target);
      pintar(fotos, 24);
    },
  })));
  pintar(mezcla, 24);
}

// La página crece mientras llegan videos y fotos: el destino se mantiene en su lugar hasta que la persona la toque.
const invitacion = location.hash === "#eventos";
let destino = invitacion ? $("#eventos") : $("#inicio");
let modo = "instant";
let espera;
const colocar = () => destino?.scrollIntoView({ behavior: modo });
const soltar = () => { destino = null; };
for (const tipo of ["pointerdown", "touchstart", "wheel", "keydown"]) addEventListener(tipo, soltar, { passive: true });
new ResizeObserver(colocar).observe(document.body);
espera = setTimeout(soltar, 5000);
if (invitacion) setTimeout(() => history.replaceState(null, "", location.pathname + location.search), 1000);

// El menú se desplaza sin cambiar la dirección, para que al volver a abrir se vea la portada.
document.addEventListener("click", (e) => {
  const enlace = e.target.closest('a[href^="#"]:not(.salto)');
  if (!enlace) return;
  e.preventDefault();
  destino = $(enlace.getAttribute("href"));
  modo = "auto";
  colocar();
  clearTimeout(espera);
  espera = setTimeout(soltar, 3000);
});

$("#menu").onclick = (e) => { if (e.target.closest("a")) $("#menu").hidePopover(); };

const tira = $("#tira");
const ancho = Math.min(350, Math.floor(innerWidth * 0.84));
$("#muro").dataset.src = `https://www.facebook.com/plugins/page.php?href=${encodeURIComponent(PAGINA)}&tabs=timeline&width=${ancho}&height=640&small_header=true&adapt_container_width=true&hide_cover=true&locale=es_LA`;
$(".flechas").onclick = (e) => {
  if (e.target.dataset.mover) tira.scrollBy({ left: Number(e.target.dataset.mover) * (ancho + 22) * Math.max(1, Math.floor(innerWidth / 500)), behavior: "smooth" });
};
function pintarPublicaciones(publicaciones) {
  tira.append(...publicaciones.map((p) => {
    const f = el("iframe", { title: p.titulo, loading: "lazy" });
    f.dataset.src = `https://www.facebook.com/plugins/post.php?href=${encodeURIComponent(`https://www.facebook.com/photo.php?fbid=${p.foto}`)}&show_text=true&width=${ancho}&locale=es_LA`;
    f.style.height = `${Math.round(ancho * p.proporcion + p.extra)}px`;
    return f;
  }));
}

try {
  const r = await fetch("/api/contenido");
  if (!r.ok) throw new Error(r.status);
  const { videos, albumes, publicaciones } = await r.json();
  pintarVideos(videos);
  pintarPublicaciones(publicaciones);
  pintarGaleria(albumes);
} catch (error) {
  console.error(error);
  if (!$(".video")) $("#lista-videos").append(el("p", {}, "No se pudieron cargar los videos. ", el("a", { href: "https://www.youtube.com/@rocafirmealasnaciones5311", textContent: "Míralos en YouTube" })));
}

// Facebook, Spotify y el mapa se cargan hasta que su sección está cerca.
const cercania = new IntersectionObserver((secciones) => {
  for (const { target, isIntersecting } of secciones) {
    if (!isIntersecting) continue;
    cercania.unobserve(target);
    for (const f of target.querySelectorAll("iframe[data-src]")) f.src = f.dataset.src;
  }
}, { rootMargin: "900px 0px" });
for (const s of document.querySelectorAll("section:has(iframe[data-src])")) cercania.observe(s);
