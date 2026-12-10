import "./styles.css";
import { Preferences } from "@capacitor/preferences";
import { api, base, configurar, usuario, salir } from "./api";
import {
  cargar,
  guardar,
  fotografiar,
  compartir,
  type Evidencia,
} from "./dispositivo";
import type { Reserva, ResultadoPiezas } from "../../src/dominio/modelo";
const app = document.querySelector<HTMLDivElement>("#app")!;
let revision = 0,
  ocupado = false,
  recoEditada = false,
  sucio = false,
  aviso = "",
  foto: { imagen: string; formato: string } | undefined,
  datosLocales: Evidencia[] = [],
  almacenListo = false;
const esc = (x: unknown) =>
  String(x ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const dinero = (x: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(
    x / 100,
  );
const fecha = (x: string) =>
  new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(x.length === 10 ? x + "T12:00:00Z" : x));
function mensaje(x: unknown) {
  return x instanceof Error
    ? x.message
    : "No se pudo completar la tarea. Intenta de nuevo.";
}
function ir(ruta: string) {
  if (ocupado) return;
  if (sucio && !confirm("Hay datos sin guardar. ¿Salir y descartarlos?"))
    return;
  sucio = false;
  foto = undefined;
  history.replaceState(null, "", "#" + ruta);
  void mostrar();
}
function estado(m: string, error = false) {
  return `<p role="${error ? "alert" : "status"}" class="aviso ${error ? "error" : ""}">${esc(m)}</p>`;
}
function encabezado(titulo: string) {
  return `<header><a class="marca" href="#" data-ir="/reservas"><b>MA</b><span>Mesa Abierta<small>En ruta</small></span></a>${usuario() ? '<button class="ligero" id="salir">Salir</button>' : ""}</header><main id="principal"><h1 tabindex="-1">${esc(titulo)}</h1>${aviso ? estado(aviso) : ""}`;
}
function cerrar() {
  return `</main><footer>Las operaciones se confirman en el servicio central.</footer>${usuario() ? '<nav aria-label="Navegación principal"><button data-ir="/reservas">Recorrido</button><button data-ir="/evidencias">Evidencias locales</button><button data-ir="/configuracion">Conexión</button></nav>' : ""}`;
}
function comun() {
  app.querySelectorAll<HTMLElement>("[data-ir]").forEach(
    (e) =>
      (e.onclick = (ev) => {
        ev.preventDefault();
        ir(e.dataset.ir!);
      }),
  );
  document.getElementById("salir")?.addEventListener("click", () => {
    if (
      !ocupado &&
      (!sucio || confirm("¿Descartar los datos sin guardar y cerrar sesión?"))
    ) {
      sucio = false;
      salir();
    }
  });
  app.querySelector("h1")?.focus();
}
function bloqueado(e: HTMLElement, m: string) {
  let a = e.querySelector(".resultado");
  if (!a) {
    a = document.createElement("div");
    a.className = "resultado";
    e.append(a);
  }
  a.innerHTML = estado(m, true);
  a.scrollIntoView({ block: "nearest" });
}
async function tarea(e: HTMLElement, fn: () => Promise<void>) {
  if (ocupado) return;
  ocupado = true;
  const controles = [
    ...app.querySelectorAll<
      | HTMLButtonElement
      | HTMLInputElement
      | HTMLTextAreaElement
      | HTMLSelectElement
    >("button,input,textarea,select"),
  ].map((x) => ({ x, disabled: x.disabled }));
  controles.forEach(({ x }) => (x.disabled = true));
  e.setAttribute("aria-busy", "true");
  try {
    await fn();
  } catch (error) {
    bloqueado(e, mensaje(error));
  } finally {
    ocupado = false;
    e.removeAttribute("aria-busy");
    controles.forEach(({ x, disabled }) => (x.disabled = disabled));
  }
}
function vistaError(titulo: string, e: unknown) {
  app.innerHTML =
    encabezado(titulo) +
    estado(mensaje(e), true) +
    '<button id="reintentar">Reintentar</button>' +
    cerrar();
  comun();
  document.getElementById("reintentar")!.onclick = () => void mostrar();
}
function locales() {
  return datosLocales.filter(
    (e) => e.servidor === base && e.usuarioId === usuario()?.id,
  );
}
async function mostrar() {
  const v = ++revision;
  aviso = aviso.slice(0, 500);
  let ruta = location.hash.slice(1) || "/reservas";
  if (!base) ruta = "/configuracion";
  else if (!usuario() && ruta !== "/configuracion") ruta = "/entrar";
  if (usuario() && ruta === "/entrar") ruta = "/reservas";
  if (ruta === "/configuracion") {
    configuracion();
    return;
  }
  if (ruta === "/entrar") {
    acceso();
    return;
  }
  app.innerHTML =
    encabezado("Cargando recorrido") +
    estado("Consultando el servicio…") +
    cerrar();
  comun();
  try {
    if (ruta === "/reservas") {
      const lista = await api.reservas();
      if (v !== revision || !usuario()) return;
      listado(lista);
    } else if (ruta.startsWith("/reserva/")) {
      const d = await api.reserva(decodeURIComponent(ruta.slice(9)));
      if (v !== revision || !usuario()) return;
      detalle(d.reserva, d.cliente);
    } else if (ruta === "/evidencias") {
      evidencias();
    } else {
      app.innerHTML =
        encabezado("Pantalla no encontrada") +
        '<p>Vuelve al recorrido para elegir una reserva.</p><button data-ir="/reservas">Ir al recorrido</button>' +
        cerrar();
      comun();
    }
  } catch (e) {
    if (v === revision && usuario())
      vistaError("No pudimos abrir el recorrido", e);
  }
}
function configuracion() {
  app.innerHTML =
    encabezado("Conexión al servicio") +
    `<p>Usa la dirección de la computadora que ejecuta el servicio. El teléfono y la computadora deben estar en la misma red.</p><form id="conexion"><label>Dirección del servicio<input type="url" name="url" required value="${esc(base)}" placeholder="http://192.168.100.39:3001" autocapitalize="none" spellcheck="false"></label><p class="ayuda">En el teléfono, localhost se refiere al propio teléfono. La dirección puede cambiar cuando cambias de red. No escribas contraseñas en esta dirección.</p><button>Guardar conexión</button></form><p>Para una demostración local se admite HTTP. Para uso fuera de la red local se requiere HTTPS.</p>${base ? `<button class="secundario" data-ir="${usuario() ? "/reservas" : "/entrar"}">Volver</button>` : ""}` +
    cerrar();
  comun();
  const f = document.querySelector<HTMLFormElement>("#conexion")!;
  f.onsubmit = (e) => {
    e.preventDefault();
    const u = String(new FormData(f).get("url")).trim();
    void tarea(f, async () => {
      const anterior = base;
      configurar(u);
      try {
        await Preferences.set({ key: "mesa-abierta.api", value: base });
      } catch (e) {
        configurar(anterior);
        throw new Error("No se pudo guardar la conexión. Reintenta.");
      }
      sucio = false;
      if (base === anterior && usuario()) {
        aviso = "La conexión no cambió. Tu sesión sigue activa.";
        history.replaceState(null, "", "#/reservas");
        await mostrar();
      } else {
        aviso = "Conexión guardada. Inicia sesión en este servicio.";
        salir(aviso);
      }
    });
  };
}
function acceso() {
  app.innerHTML =
    encabezado("Entrar al recorrido") +
    `<p>Para el personal que entrega y recoge el mobiliario.</p><form id="acceso"><label>Correo<input name="correo" type="email" required autocomplete="username" autocapitalize="none"></label><label>Contraseña<input name="password" type="password" required autocomplete="current-password"></label><button>Entrar</button></form><button class="secundario" data-ir="/configuracion">Cambiar conexión</button><p class="ayuda">La sesión se conserva únicamente mientras la app está abierta. Nunca guardamos la contraseña.</p>` +
    cerrar();
  comun();
  const f = document.querySelector<HTMLFormElement>("#acceso")!;
  f.onsubmit = (e) => {
    e.preventDefault();
    const d = new FormData(f);
    void tarea(f, async () => {
      await api.entrar(String(d.get("correo")), String(d.get("password")));
      (f.elements.namedItem("password") as HTMLInputElement).value = "";
      aviso = "";
      sucio = false;
      history.replaceState(null, "", "#/reservas");
      await mostrar();
    });
  };
}
function listado(lista: Reserva[]) {
  app.innerHTML =
    encabezado("Mi recorrido") +
    `<p>Abre una reserva para ver dirección, piezas y acciones disponibles.</p><label>Buscar folio o dirección<input type="search" id="buscar" placeholder="Ej. Salón Jardín" autocomplete="off"></label><label>Estado<select id="filtro"><option value="pendientes">Entregas y recolecciones pendientes</option><option value="apartada">Por entregar</option><option value="entregada">Por recoger</option><option value="devuelta">Devueltas</option><option value="todas">Todas</option></select></label><button class="secundario" id="actualizar">Actualizar recorrido</button><div id="lista" aria-live="polite"></div>` +
    cerrar();
  comun();
  function filtrar() {
    const q = document
      .querySelector<HTMLInputElement>("#buscar")!
      .value.toLocaleLowerCase("es-MX");
    const filtro = document.querySelector<HTMLSelectElement>("#filtro")!.value;
    const a = lista.filter(
      (r) =>
        (filtro === "todas" ||
          (filtro === "pendientes"
            ? ["apartada", "entregada"].includes(r.estado)
            : r.estado === filtro)) &&
        (r.id + " " + r.direccionEntrega)
          .toLocaleLowerCase("es-MX")
          .includes(q),
    );
    document.getElementById("lista")!.innerHTML = a.length
      ? a
          .map(
            (r) =>
              `<article><span class="etiqueta">${esc(r.estado === "apartada" ? "Por entregar" : r.estado === "entregada" ? "Por recoger" : r.estado)}</span><h2>${esc(r.direccionEntrega)}</h2><p>${esc(fecha(r.periodo.desde))} · ${esc(fecha(r.periodo.hasta))}</p><p>${r.detalles.map((x) => esc(x.cantidad + " × " + x.nombre)).join("<br>")}</p><details><summary>Ver folio completo</summary><p class="folio">${esc(r.id)}</p></details><button data-ir="/reserva/${esc(encodeURIComponent(r.id))}">Abrir reserva</button></article>`,
          )
          .join("")
      : estado(
          "No hay reservas para este filtro. Prueba otro estado o actualiza el recorrido.",
        );
    app
      .querySelectorAll<HTMLElement>("#lista [data-ir]")
      .forEach((e) => (e.onclick = () => ir(e.dataset.ir!)));
  }
  document.getElementById("buscar")!.oninput = filtrar;
  document.getElementById("filtro")!.onchange = filtrar;
  document.getElementById("actualizar")!.onclick = () => void mostrar();
  filtrar();
}
function detalle(r: Reserva, c: { nombre: string; telefono: string }) {
  foto = undefined;
  sucio = false;
  recoEditada = false;
  app.innerHTML =
    encabezado("Reserva en ruta") +
    `<button class="secundario" data-ir="/reservas">← Volver al recorrido</button><article><span class="etiqueta">${esc(r.estado)}</span><h2>${esc(r.direccionEntrega)}</h2><p>${esc(c.nombre)} · <a href="tel:${esc(c.telefono.replace(/[^+\d]/g, ""))}">${esc(c.telefono)}</a></p><p>Entrega: ${esc(fecha(r.periodo.desde))}<br>Recolección: ${esc(fecha(r.periodo.hasta))}</p><details><summary>Folio de la reserva</summary><p class="folio">${esc(r.id)}</p></details>${r.detalles.map((x) => `<p class="pieza"><strong>${x.cantidad} × ${esc(x.nombre)}</strong></p>`).join("")}<dl><dt>Renta</dt><dd>${dinero(r.rentaCentavos)}</dd><dt>Garantía</dt><dd>${dinero(r.depositoCentavos)}</dd></dl>${r.entregaReal ? `<p>Entrega registrada: ${esc(fecha(r.entregaReal))}</p>` : ""}${r.recoleccionReal ? `<p>Recolección registrada: ${esc(fecha(r.recoleccionReal))}</p><p>Cargos por incidencias: ${dinero(r.cargoIncidenciasCentavos)}</p>` : ""}</article>` +
    (r.estado === "apartada"
      ? `<form id="entrega"><h2>Registrar entrega</h2><p>Confirma que recibiste la renta de <strong>${dinero(r.rentaCentavos)}</strong> y la garantía de <strong>${dinero(r.depositoCentavos)}</strong>.</p><label class="check"><input type="checkbox" required>Verifiqué las piezas y ambos cobros.</label><button>Confirmar entrega</button></form>`
      : r.estado === "entregada"
        ? `<form id="recoleccion"><h2>Registrar recolección</h2><p>Indica cómo regresó cada artículo. El servicio calcula los cargos y los bloqueos.</p>${r.detalles
            .map(
              (x, i) =>
                `<fieldset><legend>${esc(x.nombre)} · ${x.cantidad} piezas</legend>${[
                  ["buenas", "Buenas", x.cantidad],
                  ["danadas", "Dañadas", 0],
                  ["faltantes", "Faltantes", 0],
                ]
                  .map(
                    ([n, t, v]) =>
                      `<label>${t}<input type="number" name="${n}-${i}" min="0" max="${x.cantidad}" step="1" required inputmode="numeric" value="${v}"></label>`,
                  )
                  .join("")}</fieldset>`,
            )
            .join("")}<button>Confirmar recolección</button></form>`
        : "<p>Esta reserva ya no tiene operaciones pendientes para el personal de ruta. Administración gestiona garantías y cancelaciones desde el panel.</p>") +
    `<section><h2>Evidencia del estado de las piezas</h2><p>Fotografía el mobiliario o deja una nota si no puedes usar la cámara. Se guarda solo en este teléfono; no se sube al servicio.</p><form id="evidencia"><label>Momento<select name="momento"><option>Antes de la entrega</option><option>Después de la entrega</option><option ${r.estado === "entregada" ? "selected" : ""}>Recolección e incidencias</option><option>Observación del recorrido</option></select></label><button class="secundario" type="button" id="camara">Tomar fotografía</button><div id="estado-camara" aria-live="polite"></div><div id="vista-foto"></div><label>Nota de la evidencia<textarea name="nota" required minlength="5" maxlength="1000" rows="3" placeholder="Describe el estado de las piezas"></textarea></label><button ${almacenListo ? "" : "disabled"}>Guardar evidencia en este teléfono</button></form>${almacenListo ? "" : estado("El almacenamiento no está disponible. Las operaciones del servidor siguen disponibles; conserva tu evidencia por otro medio.", true)}<button class="secundario" data-ir="/evidencias">Ver evidencias guardadas (${locales().filter((e) => e.reservaId === r.id).length})</button></section>` +
    cerrar();
  comun();
  const ef = document.querySelector<HTMLFormElement>("#evidencia")!;
  ef.oninput = () => (sucio = true);
  document.getElementById("camara")!.onclick = () =>
    void tarea(ef, async () => {
      const cuenta = usuario()?.id;
      try {
        const capturada = await fotografiar();
        if (!ef.isConnected || usuario()?.id !== cuenta) return;
        foto = capturada;
        sucio = true;
        document.getElementById("vista-foto")!.innerHTML =
          `<img alt="Fotografía recién capturada" src="data:image/${esc(foto.formato)};base64,${foto.imagen}"><button class="secundario" id="quitar-foto" type="button">Quitar esta foto</button>`;
        document.getElementById("quitar-foto")!.onclick = () => {
          foto = undefined;
          document.getElementById("vista-foto")!.innerHTML = "";
        };
        document.getElementById("estado-camara")!.innerHTML = estado(
          "Foto capturada. Agrega una nota y guarda la evidencia.",
        );
      } catch (e) {
        if (!ef.isConnected || usuario()?.id !== cuenta) return;
        document.getElementById("estado-camara")!.innerHTML = estado(
          mensaje(e),
          true,
        );
        document.querySelector<HTMLTextAreaElement>("[name=nota]")!.focus();
      }
    });
  ef.onsubmit = (e) => {
    e.preventDefault();
    const d = new FormData(ef);
    void tarea(ef, async () => {
      if (!almacenListo) throw new Error("No hay almacenamiento disponible.");
      const nota = String(d.get("nota")).trim();
      if (nota.length < 5)
        throw new Error("Escribe una nota de al menos cinco caracteres.");
      const registro: Evidencia = {
        id: crypto.randomUUID(),
        servidor: base,
        usuarioId: usuario()!.id,
        reservaId: r.id,
        momento: String(d.get("momento")),
        fecha: new Date().toISOString(),
        nota,
        ...foto,
      };
      const nuevos = [registro, ...datosLocales];
      await guardar(nuevos);
      datosLocales = nuevos;
      sucio = recoEditada;
      foto = undefined;
      ef.reset();
      document.getElementById("vista-foto")!.innerHTML = "";
      document.getElementById("estado-camara")!.innerHTML = estado(
        "Evidencia guardada en este teléfono. No se ha enviado al servidor.",
      );
    });
  };
  document
    .querySelector<HTMLFormElement>("#entrega")
    ?.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = e.currentTarget as HTMLFormElement;
      if (sucio) {
        bloqueado(
          f,
          "Guarda primero la evidencia escrita o vuelve al recorrido para descartarla.",
        );
        return;
      }
      if (
        !confirm(
          "¿Registrar la entrega y los cobros exactos? Esta acción quedará en el servicio.",
        )
      )
        return;
      void tarea(f, async () => {
        await api.entrega(r);
        aviso =
          "Entrega confirmada en el servicio. Ya puede verla el panel y el cliente.";
        await mostrar();
      });
    });
  const rf = document.querySelector<HTMLFormElement>("#recoleccion");
  if (rf) {
    rf.oninput = () => {
      sucio = true;
      recoEditada = true;
    };
    rf.onsubmit = (e) => {
      e.preventDefault();
      const d = new FormData(rf);
      const piezas: ResultadoPiezas[] = r.detalles.map((x, i) => ({
        articuloId: x.articuloId,
        buenas: Number(d.get("buenas-" + i)),
        danadas: Number(d.get("danadas-" + i)),
        faltantes: Number(d.get("faltantes-" + i)),
      }));
      if (
        piezas.some(
          (x, i) =>
            ![x.buenas, x.danadas, x.faltantes].every(
              (n) => Number.isInteger(n) && n >= 0,
            ) || x.buenas + x.danadas + x.faltantes !== r.detalles[i].cantidad,
        )
      ) {
        bloqueado(
          rf,
          "Buenas, dañadas y faltantes deben sumar las piezas entregadas de cada artículo.",
        );
        return;
      }
      if (
        foto ||
        document.querySelector<HTMLTextAreaElement>("[name=nota]")!.value.trim()
      ) {
        bloqueado(
          rf,
          "Guarda primero la evidencia antes de confirmar la recolección.",
        );
        return;
      }
      if (
        !confirm(
          "¿Registrar esta recolección? El servicio calculará los cargos por daños y faltantes.",
        )
      )
        return;
      void tarea(rf, async () => {
        const d = await api.recoleccion(r.id, piezas);
        sucio = false;
        aviso =
          "Recolección registrada. Garantía liberable: " +
          dinero(d.depositoLiberableCentavos) +
          ". La devolución se registra en el panel.";
        await mostrar();
      });
    };
  }
}
function evidencias() {
  app.innerHTML =
    encabezado("Evidencias de este teléfono") +
    `<p>Son fotografías y notas locales de tu cuenta para este servicio. No aparecen en el portal ni en el panel. Se pierden al desinstalar la app o borrar sus datos. Puedes compartir una copia por tu cuenta.</p>${
      !almacenListo
        ? estado(
            "No se pudieron leer las evidencias. No se sobrescribirá el archivo.",
            true,
          )
        : locales().length
          ? locales()
              .map(
                (e) =>
                  `<article><h2>${esc(e.momento)}</h2><p>${esc(fecha(e.fecha))}</p><details><summary>Folio completo</summary><p class="folio">${esc(e.reservaId)}</p></details><p class="nota">${esc(e.nota)}</p>${e.imagen ? `<img src="data:image/${esc(e.formato)};base64,${e.imagen}" alt="Evidencia fotográfica guardada">` : '<p class="etiqueta">Nota escrita sin fotografía</p>'}<button data-compartir="${esc(e.id)}" class="secundario">Compartir copia</button><button data-ir="/reserva/${esc(encodeURIComponent(e.reservaId))}">Abrir reserva</button><button class="peligro" data-borrar="${esc(e.id)}">Borrar evidencia local</button></article>`,
              )
              .join("")
          : estado(
              "Todavía no hay evidencias guardadas para tu cuenta y este servicio.",
            )
    }` +
    cerrar();
  comun();
  app.querySelectorAll<HTMLElement>("[data-compartir]").forEach(
    (b) =>
      (b.onclick = () =>
        void tarea(b.parentElement!, async () => {
          await compartir(locales().find((e) => e.id === b.dataset.compartir)!);
        })),
  );
  app.querySelectorAll<HTMLElement>("[data-borrar]").forEach(
    (b) =>
      (b.onclick = () => {
        if (
          !confirm(
            "¿Borrar esta evidencia del teléfono? No se puede recuperar desde el servidor.",
          )
        )
          return;
        void tarea(b.parentElement!, async () => {
          const n = datosLocales.filter((e) => e.id !== b.dataset.borrar);
          await guardar(n);
          datosLocales = n;
          await mostrar();
        });
      }),
  );
}
window.addEventListener("sesion-finalizada", (e) => {
  sucio = false;
  foto = undefined;
  aviso = (e as CustomEvent<string>).detail;
  history.replaceState(null, "", "#/entrar");
  void mostrar();
});
window.addEventListener("beforeunload", (e) => {
  if (sucio) {
    e.preventDefault();
    e.returnValue = "";
  }
});
window.addEventListener("hashchange", () => {
  if (ocupado) return;
  if (sucio && !confirm("¿Descartar los datos sin guardar?")) {
    history.back();
    return;
  }
  sucio = false;
  void mostrar();
});
window.addEventListener("offline", () => {
  aviso =
    "Sin conexión. Las operaciones necesitan el servicio. Tus evidencias guardadas siguen en el teléfono.";
  const x = document.createElement("p");
  x.className = "aviso error";
  x.setAttribute("role", "alert");
  x.textContent = aviso;
  document.querySelector("main")?.prepend(x);
});
async function iniciar() {
  try {
    const c = await Preferences.get({ key: "mesa-abierta.api" });
    const d = await fetch("/config.json").then((r) => r.json());
    configurar(c.value || d.apiUrl);
  } catch {
    aviso = "Configura la conexión para comenzar.";
  }
  try {
    datosLocales = await cargar();
    almacenListo = true;
  } catch (e) {
    aviso = mensaje(e);
  }
  await mostrar();
}
void iniciar();
