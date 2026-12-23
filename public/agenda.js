const $ = (s) => document.querySelector(s);
const el = (tag, props = {}, ...hijos) => {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...hijos);
  return n;
};
// Las fechas se manejan como texto AAAA-MM-DD, en hora de la Ciudad de México.
const hoy = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Mexico_City" }).format();
const aFecha = (f) => new Date(`${f}T12:00:00Z`);
const aTexto = (d) => d.toISOString().slice(0, 10);
const formato = (f, opciones) => aFecha(f).toLocaleDateString("es-MX", { timeZone: "UTC", ...opciones });
const hora = (h) => {
  if (!h) return "";
  const [a, m] = h.split(":").map(Number);
  return `${a % 12 || 12}:${String(m).padStart(2, "0")} ${a < 12 ? "a.m." : "p.m."}`;
};
const esDomingo = (f) => aFecha(f).getUTCDay() === 0;
const reunion = (f) => ({ titulo: "Reunión dominical", fecha: f, hora: "12:00", lugar: "", detalle: "", fijo: true });

let datos = { eventos: [], notas: [] };
let mes = hoy.slice(0, 7);
let elegido = "";
let codigo = "";
try { codigo = sessionStorage.getItem("codigo") ?? ""; } catch {}

async function pedir(cuerpo, clave = codigo) {
  const r = await fetch("/api/agenda", cuerpo && {
    method: "POST", headers: { "Content-Type": "application/json", "X-Codigo": encodeURIComponent(clave) }, body: JSON.stringify(cuerpo),
  });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error ?? "No se pudo guardar. Revisa tu conexión e intenta de nuevo."), { estado: r.status });
  datos = d;
  pintar();
}

function guardarCodigo(c) {
  codigo = c;
  try { c ? sessionStorage.setItem("codigo", c) : sessionStorage.removeItem("codigo"); } catch {}
  document.body.classList.toggle("admin", Boolean(c));
  $("[data-entrar]").textContent = c ? "Salir" : "Administrar";
  pintar();
}

function sumar(f, dias) {
  const d = aFecha(f);
  d.setUTCDate(d.getUTCDate() + dias);
  return aTexto(d);
}
const delDia = (f) => [...(esDomingo(f) ? [reunion(f)] : []), ...datos.eventos.filter((e) => e.fecha === f)].sort((a, b) => a.hora.localeCompare(b.hora));

const proximoDomingo = () => sumar(hoy, (7 - aFecha(hoy).getUTCDay()) % 7);
const horario = (e) => (e.fijo ? "12:00 a 2:00 p.m." : hora(e.hora));

// Sin una fecha elegida, la hoja muestra lo más próximo.
const enHoja = () => elegido || [proximoDomingo(), ...datos.eventos.map((e) => e.fecha).filter((f) => f >= hoy)].sort()[0];

function elegir(f) {
  elegido = f;
  if (f) mes = f.slice(0, 7);
  pintar();
  $("#hoja").scrollIntoView({ block: "nearest" });
}

function pintarCalendario() {
  $("#mes").textContent = formato(`${mes}-01`, { month: "long", year: "numeric" });
  $("#ver-proximos").hidden = !elegido && mes === hoy.slice(0, 7);
  const enfocado = document.activeElement?.dataset.dia;
  const celdas = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((d) => el("b", { textContent: d }));
  for (let f = `${mes}-01`; f.startsWith(mes); f = sumar(f, 1)) {
    const cosas = delDia(f);
    const eventos = cosas.filter((e) => !e.fijo);
    const clases = [f === hoy && "hoy", f < hoy && "pasado", esDomingo(f) && "dom", eventos.length && "con-evento"];
    const celda = el("button", {
      className: clases.filter(Boolean).join(" "), ariaPressed: String(f === enHoja()), onclick: () => elegir(f),
      ariaLabel: [formato(f, { day: "numeric", month: "long" }), ...cosas.map((e) => e.titulo)].join(", "),
    }, el("i", { textContent: Number(f.slice(8)) }),
      ...(eventos.length ? [el("em", { textContent: eventos[0].titulo + (eventos.length > 1 ? ` y ${eventos.length - 1} más` : "") })] : []));
    celda.dataset.dia = f;
    celdas.push(celda);
  }
  celdas[7].style.gridColumnStart = aFecha(`${mes}-01`).getUTCDay() + 1;
  $("#dias").replaceChildren(...celdas);
  if (enfocado) $(`[data-dia="${enfocado}"]`)?.focus({ preventScroll: true });
}

function enlaceCalendario(e) {
  const junto = (f) => f.replaceAll("-", "");
  let fechas = `${junto(e.fecha)}/${junto(sumar(e.fecha, 1))}`;
  if (e.hora) {
    // Se reservan dos horas; la hora local se interpreta con ctz.
    const inicio = new Date(`${e.fecha}T${e.hora}:00Z`);
    const marca = (d) => d.toISOString().slice(0, 19).replace(/[-:]/g, "");
    fechas = `${marca(inicio)}/${marca(new Date(inicio.getTime() + 72e5))}`;
  }
  const q = new URLSearchParams({
    action: "TEMPLATE", text: `${e.titulo}, Roca Firme a las Naciones`, dates: fechas, ctz: "America/Mexico_City", details: e.detalle,
    location: e.lugar || (e.fijo ? "Calle 16 de Marzo de 1861 2146, Leyes de Reforma 3ra Sección, Iztapalapa, 09310 CDMX" : ""),
  });
  if (e.fijo) q.set("recur", "RRULE:FREQ=WEEKLY;BYDAY=SU");
  return `https://calendar.google.com/calendar/render?${q}`;
}

function enlaceInvitar(e) {
  const texto = [`Te invito: ${e.titulo}`, [formato(e.fecha, { weekday: "long", day: "numeric", month: "long" }), horario(e)].filter(Boolean).join(", "), e.lugar, `${location.origin}/#eventos`];
  return `https://wa.me/?text=${encodeURIComponent(texto.filter(Boolean).join("\n"))}`;
}

function pintarHoja() {
  const f = enHoja();
  const hoja = $("#hoja");
  const cosas = delDia(f);
  const faltan = (aFecha(f) - aFecha(hoy)) / 864e5;
  // Al cambiar de día, la hoja anterior se arranca del bloque.
  if (hoja.dataset.fecha && hoja.dataset.fecha !== f && !matchMedia("(prefers-reduced-motion:reduce)").matches) {
    const vieja = hoja.cloneNode(true);
    vieja.removeAttribute("id");
    vieja.removeAttribute("aria-live");
    vieja.className = "arrancada";
    vieja.inert = true;
    hoja.after(vieja);
    vieja.animate([{}, { transform: "rotate(-5deg)", opacity: 1, offset: 0.35 }, { transform: "translateY(9rem) rotate(-13deg)", opacity: 0 }], { duration: 520, easing: "ease-in" }).finished.finally(() => vieja.remove());
  }
  hoja.dataset.fecha = f;
  hoja.replaceChildren(
    el("p", { className: "hoja-mes", textContent: formato(f, { month: "long", year: "numeric" }) }),
    el("p", { className: `hoja-dia${esDomingo(f) ? " dorado" : ""}`, textContent: Number(f.slice(8)) }),
    el("p", { className: "hoja-semana", textContent: formato(f, { weekday: "long" }) }),
    ...(faltan >= 0 && cosas.length ? [el("p", { className: "falta", textContent: ["Hoy", "Mañana"][faltan] ?? `Faltan ${faltan} días` })] : []),
    ...cosas.map((e) => el("div", { className: "cita" }, el("h4", { textContent: e.titulo }),
      ...[horario(e), e.lugar, e.detalle].filter(Boolean).map((t) => el("p", { textContent: t })),
      ...(faltan >= 0 ? [el("div", { className: "control" },
        el("a", { href: enlaceInvitar(e), target: "_blank", rel: "noopener", textContent: "Invitar por WhatsApp" }),
        el("a", { href: enlaceCalendario(e), target: "_blank", rel: "noopener", textContent: "Guardar en Google Calendar" }))] : []),
      ...acciones("evento", e))),
    ...(cosas.length ? [] : [el("div", { className: "cita" }, el("p", { textContent: "No hay eventos este día." }))]),
  );
}

function acciones(tipo, cosa) {
  if (!codigo || cosa.fijo) return [];
  return [el("div", { className: "control" },
    el("button", { className: "enlace", textContent: "Editar", onclick: () => abrir(tipo, cosa) }),
    el("button", { className: "enlace", textContent: "Borrar", onclick: () => abrir("borrar", { ...cosa, tipo }) }))];
}

function pintarLista() {
  const eventos = datos.eventos.filter((e) => e.fecha >= hoy);
  // Las reuniones de los domingos completan la lista cuando hay pocos eventos.
  const domingos = Array.from({ length: Math.max(1, 3 - eventos.length) }, (_, i) => reunion(sumar(proximoDomingo(), i * 7)));
  const lista = [...domingos, ...eventos].sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  $("#lista-eventos").replaceChildren(...lista.map((e) => el("li", {}, el("button", { onclick: () => elegir(e.fecha) },
    el("time", { dateTime: e.fecha }, String(Number(e.fecha.slice(8))), el("small", { textContent: formato(e.fecha, { month: "short" }) })),
    el("span", {}, el("strong", { textContent: e.titulo }), [formato(e.fecha, { weekday: "long" }), horario(e), e.lugar].filter(Boolean).join(", "))))));
}

function pintarNotas() {
  $("#notas").hidden = !datos.notas.length && !codigo;
  $("#lista-notas").replaceChildren(...datos.notas.map((n) => el("li", {}, el("h3", { textContent: n.titulo }),
    el("time", { dateTime: n.creada, textContent: formato(n.creada, { day: "numeric", month: "long", year: "numeric" }) }),
    el("p", { textContent: n.texto }), ...acciones("nota", n))));
}

function pintar() { pintarCalendario(); pintarHoja(); pintarLista(); pintarNotas(); }

// Cada formulario: título, botón y campos [nombre, etiqueta, propiedades].
const FORMULARIOS = {
  entrar: ["Administrar", "Entrar", [["codigo", "Código", { type: "password", required: true, autocomplete: "current-password" }]]],
  codigo: ["Cambiar código", "Cambiar código", [["nuevo", "Código nuevo (mínimo 8 caracteres)", { type: "password", required: true, minLength: 8, maxLength: 64, autocomplete: "new-password" }], ["otra", "Repite el código nuevo", { type: "password", required: true, autocomplete: "new-password" }]]],
  evento: ["Evento", "Guardar evento", [["titulo", "Nombre del evento", { required: true, maxLength: 100 }], ["fecha", "Fecha", { type: "date", required: true }], ["hora", "Hora (opcional)", { type: "time" }], ["lugar", "Lugar (opcional)", { maxLength: 120 }], ["detalle", "Detalles (opcional)", { maxLength: 1000 }, "textarea"]]],
  nota: ["Nota", "Guardar nota", [["titulo", "Título", { required: true, maxLength: 100 }], ["texto", "Nota", { required: true, maxLength: 4000 }, "textarea"]]],
  borrar: ["", "Borrar", []],
};
const editor = $("#editor");
const formulario = editor.querySelector("form");
let tarea = null;

function abrir(tipo, cosa = {}) {
  const [titulo, boton, campos] = FORMULARIOS[tipo];
  tarea = { tipo, cosa };
  $("#editor-titulo").textContent = tipo === "borrar" ? `¿Borrar «${cosa.titulo}»? No se puede deshacer.` : titulo;
  $("#editor-error").textContent = "";
  formulario.querySelector("[type=submit]").textContent = boton;
  $("#campos").replaceChildren(...campos.map(([name, etiqueta, props, tag = "input"]) =>
    el("label", {}, etiqueta, el(tag, { name, ...props, value: cosa[name] ?? "" }))));
  editor.showModal();
}

formulario.onsubmit = async (e) => {
  e.preventDefault();
  const boton = formulario.querySelector("[type=submit]");
  const v = Object.fromEntries(new FormData(formulario));
  const { tipo, cosa } = tarea;
  boton.disabled = true;
  try {
    if (tipo === "entrar") {
      await pedir({ accion: "entrar" }, v.codigo);
      guardarCodigo(v.codigo);
    } else if (tipo === "codigo") {
      if (v.nuevo !== v.otra) throw new Error("Los dos códigos no coinciden.");
      await pedir({ accion: "codigo", nuevo: v.nuevo });
      guardarCodigo(v.nuevo);
    } else if (tipo === "borrar") {
      await pedir({ accion: `borrar-${cosa.tipo}`, id: cosa.id });
    } else {
      await pedir({ accion: tipo, id: cosa.id, ...v });
      if (tipo === "evento") { elegir(v.fecha); }
    }
    editor.close();
  } catch (error) {
    $("#editor-error").textContent = error.message;
    if (error.estado === 401 && tipo !== "entrar") guardarCodigo("");
  } finally {
    boton.disabled = false;
  }
};

document.addEventListener("click", (e) => {
  const d = e.target.dataset ?? {};
  if ("entrar" in d) codigo ? guardarCodigo("") : abrir("entrar");
  else if ("codigo" in d) abrir("codigo");
  else if (d.nuevo) abrir(d.nuevo, d.nuevo === "evento" ? { fecha: elegido || hoy } : {});
  else if ("cancelar" in d) editor.close();
  else if (e.target.id === "ver-proximos") { mes = hoy.slice(0, 7); elegir(""); }
  else if (d.mes) {
    const m = aFecha(`${mes}-01`);
    m.setUTCMonth(m.getUTCMonth() + Number(d.mes));
    mes = aTexto(m).slice(0, 7);
    pintarCalendario();
  }
});

guardarCodigo(codigo);
pedir().catch((error) => console.error(error));
