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

const delDia = (f) => [...(esDomingo(f) ? [reunion(f)] : []), ...datos.eventos.filter((e) => e.fecha === f)].sort((a, b) => a.hora.localeCompare(b.hora));

function pintarCalendario() {
  $("#mes").textContent = formato(`${mes}-01`, { month: "long", year: "numeric" });
  const dia = aFecha(`${mes}-01`);
  const celdas = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"].map((d) => el("b", { textContent: d }));
  for (let i = 0; i < dia.getUTCDay(); i++) celdas.push(el("span", { className: "fuera" }));
  for (; aTexto(dia).startsWith(mes); dia.setUTCDate(dia.getUTCDate() + 1)) {
    const f = aTexto(dia);
    const cosas = delDia(f);
    const celda = el(cosas.length ? "button" : "span", { className: f === hoy ? "hoy" : "" }, el("i", { textContent: dia.getUTCDate() }),
      ...cosas.slice(0, 2).map((e) => el("em", { className: e.fijo ? "" : "evento", textContent: e.fijo ? "Reunión" : e.titulo })));
    if (cosas.length) {
      celda.ariaLabel = `${formato(f, { day: "numeric", month: "long" })}: ${cosas.map((e) => e.titulo).join(", ")}`;
      celda.ariaPressed = String(f === elegido);
      celda.onclick = () => { elegido = f === elegido ? "" : f; pintar(); };
    }
    celdas.push(celda);
  }
  while ((celdas.length - 7) % 7) celdas.push(el("span", { className: "fuera" }));
  $("#dias").replaceChildren(...celdas);
}

function acciones(tipo, cosa) {
  if (!codigo || cosa.fijo) return [];
  return [el("div", { className: "control" },
    el("button", { className: "enlace", textContent: "Editar", onclick: () => abrir(tipo, cosa) }),
    el("button", { className: "enlace", textContent: "Borrar", onclick: () => abrir("borrar", { ...cosa, tipo }) }))];
}

function pintarLista() {
  const domingo = aFecha(hoy);
  domingo.setUTCDate(domingo.getUTCDate() + ((7 - domingo.getUTCDay()) % 7));
  const lista = elegido ? delDia(elegido)
    : [reunion(aTexto(domingo)), ...datos.eventos.filter((e) => e.fecha >= hoy)].sort((a, b) => (a.fecha + a.hora).localeCompare(b.fecha + b.hora));
  $("#titulo-lista").textContent = elegido ? formato(elegido, { weekday: "long", day: "numeric", month: "long" }) : "Próximos eventos";
  $("#ver-proximos").hidden = !elegido;
  $("#lista-eventos").replaceChildren(...lista.map((e) => el("li", {},
    el("time", { dateTime: e.fecha }, String(aFecha(e.fecha).getUTCDate()), el("small", { textContent: formato(e.fecha, { month: "short" }) })),
    el("div", {}, el("strong", { textContent: e.titulo }),
      el("span", { textContent: [formato(e.fecha, { weekday: "long" }), e.fijo ? "12:00 a 2:00 p.m." : hora(e.hora), e.lugar].filter(Boolean).join(", ") }),
      ...(e.detalle ? [el("p", { textContent: e.detalle })] : []), ...acciones("evento", e)))));
}

function pintarNotas() {
  $("#notas").hidden = !datos.notas.length && !codigo;
  $("#lista-notas").replaceChildren(...datos.notas.map((n) => el("li", {}, el("h3", { textContent: n.titulo }),
    el("time", { dateTime: n.creada, textContent: formato(n.creada, { day: "numeric", month: "long", year: "numeric" }) }),
    el("p", { textContent: n.texto }), ...acciones("nota", n))));
}

function pintar() { pintarCalendario(); pintarLista(); pintarNotas(); }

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
      if (tipo === "evento") { mes = v.fecha.slice(0, 7); elegido = ""; pintar(); }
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
  else if (e.target.id === "ver-proximos") { elegido = ""; pintar(); }
  else if (d.mes) {
    const m = aFecha(`${mes}-01`);
    m.setUTCMonth(m.getUTCMonth() + Number(d.mes));
    mes = aTexto(m).slice(0, 7);
    pintarCalendario();
  }
});

guardarCodigo(codigo);
pedir().catch((error) => console.error(error));
