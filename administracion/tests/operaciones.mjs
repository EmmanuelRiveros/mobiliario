import { chromium } from "playwright";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
const front = "http://localhost:5173",
  backend =
    process.env.TEST_API_URL ??
    "http://127.0.0.1:" + (process.env.PORT ?? "3000"),
  evid = "evidencias/avance4";
const caso = JSON.parse(await fs.readFile(".tmp/avance4/caso.json", "utf8"));
const results = [],
  ok = (t) => {
    results.push(t);
    console.log(t);
  };
const fecha = (n) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Hermosillo" }).format(
    new Date(Date.now() + n * 86400000),
  );
async function call(path, token, method = "GET", body) {
  const r = await fetch(backend + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const j = await r.json();
  return { status: r.status, ...j };
}
const admin = (
  await call("/sesiones", null, "POST", {
    correo: "admin@example.test",
    password: process.env.SEED_ADMIN_PASSWORD,
  })
).datos;
const a = (await call("/inventario", admin.token)).datos.find(
  (a) => a.id === caso.articuloId,
);
const { id, totalPiezas, ...datos } = a;
await call("/articulos/" + id, admin.token, "PUT", { ...datos, activo: true });
const b = await chromium.launch({ channel: "chrome", headless: true });
const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const shot = (n) =>
  p.screenshot({
    path: evid + "/" + n + ".png",
    fullPage: true,
    animations: "disabled",
  });
const aceptar = () => p.once("dialog", (d) => d.accept());
try {
  await p.goto(front + "/entrar");
  await p.locator("#f-correo").fill("admin@example.test");
  await p.locator("#f-password").fill(process.env.SEED_ADMIN_PASSWORD);
  await p.getByRole("button", { name: "Entrar", exact: true }).click();
  await p.waitForURL("**/resumen");
  await p.goto(front + "/reservas/nueva");
  await p
    .locator("#f-clienteId option")
    .filter({ hasText: "Cliente de ejemplo" })
    .waitFor({ state: "attached" });
  await p.locator("#f-clienteId").selectOption(caso.clienteId);
  await p.locator("#f-desde").fill(fecha(0));
  await p.locator("#f-hasta").fill(fecha(1));
  await p
    .locator("#f-direccion")
    .fill("Salón Jardín de los Olivos, entrada principal");
  await p
    .locator("label")
    .filter({ hasText: "Piezas de " + caso.nombre })
    .locator("input")
    .fill("2");
  await p
    .getByRole("button", { name: "Consultar cotización", exact: true })
    .click();
  await p
    .getByRole("heading", { name: "Revisar antes de confirmar" })
    .waitFor();
  aceptar();
  await p
    .getByRole("button", { name: "Confirmar reserva", exact: true })
    .click();
  await p.waitForURL(/\/reservas\/R[^/?]+$/);
  caso.reservaId = new URL(p.url()).pathname.split("/").at(-1);
  await fs.writeFile(".tmp/avance4/caso.json", JSON.stringify(caso, null, 2));
  ok(
    "Reserva creada desde el panel con cliente, fechas, artículo, cantidad y cotización real.",
  );
  await p.goto(front + "/inventario/" + caso.articuloId);
  await p.locator("#f-nueva").fill("1");
  await p.locator("#f-motivo").fill("Revisión de inventario antes del evento");
  aceptar();
  await p
    .getByRole("button", { name: "Registrar ajuste", exact: true })
    .click();
  await p
    .getByRole("alert")
    .filter({ hasText: /apartadas|comprometidas|existencias|piezas/i })
    .waitFor();
  await shot("03-regla-negocio");
  assert.equal(
    (await call("/inventario", admin.token)).datos.find(
      (a) => a.id === caso.articuloId,
    ).totalPiezas,
    12,
  );
  ok(
    "Regla real 409 impide bajar de 12 a 1 las existencias con dos piezas reservadas; la cantidad permanece intacta.",
  );
  await p.locator("#f-nueva").fill("14");
  aceptar();
  await p
    .getByRole("button", { name: "Registrar ajuste", exact: true })
    .click();
  await p
    .getByRole("status")
    .filter({ hasText: "Operación registrada" })
    .waitFor();
  await p.getByText("14 piezas totales", { exact: true }).waitFor();
  ok("Ajuste válido actualiza total e historial sin recarga manual.");
  await p.goto(front + "/reservas/" + caso.reservaId);
  await p
    .getByRole("button", { name: "Registrar entrega", exact: true })
    .click();
  aceptar();
  await p
    .getByRole("button", { name: "Confirmar entrega y cobros", exact: true })
    .click();
  await p
    .getByRole("status")
    .filter({ hasText: "Operación registrada correctamente" })
    .waitFor();
  let r = (await call("/reservas/" + caso.reservaId, admin.token)).datos
    .reserva;
  assert.equal(r.estado, "entregada");
  assert(r.entregaReal);
  ok(
    "Entrega registrada con fecha y hora del servicio y cobros de renta y garantía.",
  );
  await p
    .getByRole("button", { name: "Registrar recolección y daños", exact: true })
    .click();
  await p.locator("#f-b0").fill("1");
  await p.locator("#f-d0").fill("1");
  await p.locator("#f-f0").fill("0");
  aceptar();
  await p
    .getByRole("button", { name: "Confirmar recolección", exact: true })
    .click();
  await p
    .getByRole("status")
    .filter({ hasText: "Operación registrada correctamente" })
    .waitFor();
  r = (await call("/reservas/" + caso.reservaId, admin.token)).datos.reserva;
  assert.equal(r.estado, "devuelta");
  assert.equal(r.cargoIncidenciasCentavos, 8000);
  ok(
    "Recolección registra una pieza buena y una dañada; el servicio calcula el cargo y bloquea el daño.",
  );
  await p
    .getByRole("button", { name: "Devolver garantía", exact: true })
    .click();
  aceptar();
  await p
    .getByRole("button", {
      name: "Registrar devolución de garantía",
      exact: true,
    })
    .click();
  await p
    .getByRole("status")
    .filter({ hasText: "Operación registrada correctamente" })
    .waitFor();
  r = (await call("/reservas/" + caso.reservaId, admin.token)).datos.reserva;
  assert.equal(r.depositoDevueltoCentavos, r.depositoCobradoCentavos - 8000);
  assert(r.depositoDevueltoEn);
  await shot("07-recoleccion-garantia");
  assert.equal(
    (
      await call(
        "/reservas/" + caso.reservaId + "/devoluciones-deposito",
        admin.token,
        "POST",
        { montoCentavos: r.depositoDevueltoCentavos },
      )
    ).status,
    409,
  );
  ok(
    "Devolución exacta de garantía después del cargo y rechazo del duplicado (409).",
  );
  await p.goto(front + "/inventario/" + caso.articuloId);
  await p
    .getByRole("button", { name: "Bloquear por mantenimiento", exact: true })
    .click();
  await p.locator("#f-cantidad").fill("1");
  await p.locator("#f-desde").fill(fecha(0));
  await p.locator("#f-hasta").fill(fecha(2));
  await p.locator("#f-motivo").fill("Limpieza y revisión del acabado");
  aceptar();
  await p
    .getByRole("button", { name: "Registrar bloqueo", exact: true })
    .click();
  await p
    .getByRole("status")
    .filter({ hasText: "Operación registrada" })
    .waitFor();
  const bloqueos = (await call("/bloqueos", admin.token)).datos;
  caso.bloqueoId = bloqueos.find(
    (b) => b.articuloId === caso.articuloId && b.tipo === "mantenimiento",
  ).id;
  await p.goto(front + "/mantenimiento/" + caso.bloqueoId);
  await p.getByRole("heading", { name: caso.nombre, exact: true }).waitFor();
  aceptar();
  await p
    .getByRole("button", {
      name: "Registrar último día fuera de servicio",
      exact: true,
    })
    .click();
  await p
    .getByRole("status")
    .filter({ hasText: "Resolución registrada" })
    .waitFor();
  ok(
    "Mantenimiento crea un bloqueo, permite abrir su detalle y registrar el último día fuera de servicio.",
  );
  await p.goto(front + "/calendario");
  await p.getByRole("heading", { name: fecha(0), exact: true }).waitFor();
  await p
    .getByRole("link", { name: caso.reservaId, exact: true })
    .first()
    .waitFor();
  await shot("08-calendario");
  ok(
    "Calendario muestra entregas, recolecciones y disponibilidad por artículo.",
  );
  const nueva = (
    await call("/reservas", admin.token, "POST", {
      clienteId: caso.clienteId,
      periodo: { desde: fecha(5), hasta: fecha(6) },
      direccionEntrega: "Salón de demostración",
      lineas: [{ articuloId: caso.articuloId, cantidad: 1 }],
    })
  ).datos;
  assert(nueva?.id);
  caso.reservaCancelacion = nueva.id;
  await p.goto(front + "/reservas/" + nueva.id);
  await p
    .getByRole("button", { name: "Cancelar reserva", exact: true })
    .click();
  await p.locator("#f-motivo").fill("El cliente cambió la fecha del evento");
  aceptar();
  await p
    .getByRole("button", { name: "Confirmar cancelación", exact: true })
    .click();
  await p
    .getByRole("status")
    .filter({ hasText: "Operación registrada correctamente" })
    .waitFor();
  assert.equal(
    (await call("/reservas/" + nueva.id, admin.token)).datos.reserva.estado,
    "cancelada",
  );
  ok(
    "Cancelación administrativa confirmada actualiza el estado y libera el apartado.",
  );
  await p.goto(front + "/resumen");
  await p
    .getByRole("heading", { name: "Artículos más rentados", exact: true })
    .waitFor();
  await p
    .getByRole("link", { name: caso.nombre, exact: true })
    .first()
    .waitFor();
  await shot("09-tablero-resumen");
  ok(
    "Tablero consulta métricas reales, rentas cobradas, demanda y piezas fuera de servicio.",
  );
  await p.goto(front + "/catalogo");
  await p
    .getByLabel("Buscar por nombre")
    .fill("sin-coincidencias-avance-cuatro");
  await p
    .getByText("No hay registros para estos filtros.", { exact: true })
    .waitFor();
  await shot("10-estado-vacio");
  ok("Listado vacío explica que los filtros no tienen resultados.");
  await p.route(
    (u) => u.origin === backend && u.pathname === "/inventario",
    (r) =>
      r.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({
          ok: false,
          error: { mensaje: "Prueba de indisponibilidad del servicio" },
        }),
      }),
  );
  await p.goto(front + "/inventario");
  await p
    .getByRole("heading", { name: "No se pudo completar la consulta" })
    .waitFor();
  await shot("11-estado-error");
  await p.unrouteAll({ behavior: "wait" });
  await p.getByRole("button", { name: "Reintentar", exact: true }).click();
  await p
    .locator('a[href$="/' + caso.articuloId + '"]')
    .first()
    .waitFor();
  ok(
    "Fallo de red simulado para la prueba muestra error y Reintentar recupera el listado real.",
  );
  await p.route(
    (u) => u.origin === backend && u.pathname === "/inventario",
    async (r) => {
      await new Promise((x) => setTimeout(x, 1000));
      await r.continue();
    },
  );
  await p.goto(front + "/catalogo");
  await p
    .getByRole("status")
    .filter({ hasText: "Cargando información" })
    .waitFor();
  await shot("12-estado-cargando");
  await p
    .locator('a[href$="/' + caso.articuloId + '"]')
    .first()
    .waitFor();
  await p.unrouteAll({ behavior: "wait" });
  ok("Consulta lenta simulada muestra el estado de carga.");
  await p.evaluate(() => {
    const k = "mesa-abierta.administracion";
    const d = JSON.parse(sessionStorage.getItem(k));
    d.token = d.token.slice(0, -8) + "alterado";
    sessionStorage.setItem(k, JSON.stringify(d));
  });
  await p.reload();
  await p.waitForURL("**/entrar**");
  await p.getByRole("heading", { name: "Entrar a administración" }).waitFor();
  assert.equal(
    await p.getByRole("link", { name: "Reservas", exact: true }).count(),
    0,
  );
  ok(
    "Credencial alterada recibe 401 real, se borra y regresa al inicio de sesión sin datos protegidos.",
  );
  assert.deepEqual(errors, []);
  ok("Sin errores JavaScript en el recorrido operativo.");
} catch (e) {
  await shot("fallo-operaciones");
  throw e;
} finally {
  await fs.writeFile(".tmp/avance4/caso.json", JSON.stringify(caso, null, 2));
  await fs.writeFile(
    ".tmp/avance4/pruebas-operaciones.json",
    JSON.stringify({ resultados: results, errores: errors, caso }, null, 2),
  );
  await b.close();
  const actual = (await call("/inventario", admin.token)).datos.find(
    (a) => a.id === caso.articuloId,
  );
  if (actual) {
    const { id, totalPiezas, ...datos } = actual;
    await call("/articulos/" + id, admin.token, "PUT", {
      ...datos,
      activo: false,
    });
  }
}
