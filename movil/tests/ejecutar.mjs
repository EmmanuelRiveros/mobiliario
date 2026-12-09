import { chromium } from "playwright";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
process.chdir(fileURLToPath(new URL("../../", import.meta.url)));
process.loadEnvFile(".env");
const B = "http://127.0.0.1:" + (process.env.PORT || 3001),
  front = "http://localhost:5180",
  ev = "evidencias/avance5";
await mkdir(ev, { recursive: true });
const resultados = [],
  errores = [];
const ok = (t) => {
  resultados.push(t);
  console.log(t);
};
async function call(path, token, body, method) {
  const r = await fetch(B + path, {
    method: method || (body ? "POST" : "GET"),
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const j = await r.json();
  return { status: r.status, ...j };
}
const a = (
  await call("/sesiones", null, {
    correo: "admin@example.test",
    password: process.env.SEED_ADMIN_PASSWORD,
  })
).datos;
const c = (
  await call("/sesiones", null, {
    correo: "cliente@example.test",
    password: process.env.SEED_CLIENT_PASSWORD,
  })
).datos;
assert(a?.token && c?.token);
const articulo = (
  await call("/articulos", a.token, {
    nombre: "Mesa de apoyo del recorrido",
    descripcion: "Mesa de apoyo para el equipo de entrega en eventos.",
    categoria: "Mesas",
    fotografias: ["docs/imagenes/mesa.svg"],
    precioDiaCentavos: 20000,
    cargoDanoCentavos: 10000,
    valorReposicionCentavos: 90000,
    totalPiezas: 8,
    activo: true,
  })
).datos;
assert(articulo?.id);
const hoy = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Hermosillo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date()),
  d = new Date(hoy + "T12:00:00Z");
d.setUTCDate(d.getUTCDate() + 1);
const res = (
  await call("/reservas", a.token, {
    periodo: { desde: hoy, hasta: d.toISOString().slice(0, 10) },
    lineas: [{ articuloId: articulo.id, cantidad: 2 }],
    direccionEntrega: "Salón Los Naranjos, puerta principal",
    clienteId: c.usuario.id,
  })
).datos;
assert(res?.id);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 412, height: 915 },
  isMobile: true,
  hasTouch: true,
});
const p = await context.newPage();
p.on("pageerror", (e) => errores.push(e.message));
p.on("dialog", (d) => d.accept());
async function shot(n) {
  await p.screenshot({
    path: ev + "/" + n + ".png",
    fullPage: true,
    animations: "disabled",
  });
}
async function click(n) {
  await p.getByRole("button", { name: n, exact: true }).click();
}
async function login(correo, password) {
  await p.getByLabel("Correo", { exact: true }).fill(correo);
  await p.getByLabel("Contraseña", { exact: true }).fill(password);
  await click("Entrar");
}
try {
  await p.goto(front + "/#/reserva/" + res.id);
  await p
    .getByRole("heading", { name: "Entrar al recorrido", exact: true })
    .waitFor();
  ok("Sin sesión: no se muestra una reserva protegida.");
  await click("Cambiar conexión");
  await p.getByLabel("Dirección del servicio").fill(B);
  await click("Guardar conexión");
  await p
    .getByRole("heading", { name: "Entrar al recorrido", exact: true })
    .waitFor();
  ok("La conexión se configura y guarda desde la interfaz.");
  await login("cliente@example.test", process.env.SEED_CLIENT_PASSWORD);
  await p
    .getByText("Esta app es para el personal.", { exact: false })
    .waitFor();
  assert.equal(
    await p.getByRole("button", { name: "Recorrido", exact: true }).count(),
    0,
  );
  ok("Se rechaza el rol cliente sin menú operativo.");
  await login("admin@example.test", process.env.SEED_ADMIN_PASSWORD);
  await p.getByRole("heading", { name: "Mi recorrido", exact: true }).waitFor();
  await p.getByLabel("Buscar folio o dirección").fill(res.id);
  await shot("01-recorrido.png".replace(".png", ""));
  ok(
    "El administrador consulta las reservas reales y puede filtrar por folio.",
  );
  await click("Abrir reserva");
  await p
    .getByRole("heading", { name: "Reserva en ruta", exact: true })
    .waitFor();
  await shot("02-reserva");
  assert(
    await p
      .getByText("Salón Los Naranjos, puerta principal", { exact: true })
      .count(),
  );
  ok("La ficha recupera dirección, cliente y piezas del servicio.");
  await click("Tomar fotografía");
  await p
    .getByText("La cámara nativa está disponible en la app Android.", {
      exact: false,
    })
    .waitFor();
  await shot("03-alternativa-web");
  ok("Sin cámara nativa se avisa y se ofrece la nota escrita.");
  await p
    .getByLabel("Nota de la evidencia")
    .fill("Dos piezas completas; sin daños visibles antes de la salida.");
  await click("Guardar evidencia en este teléfono");
  await p
    .getByText("Evidencia guardada en este teléfono.", { exact: false })
    .waitFor();
  await click("Evidencias locales");
  await p
    .getByText("Dos piezas completas; sin daños visibles antes de la salida.", {
      exact: true,
    })
    .waitFor();
  await shot("04-nota-local");
  ok(
    "La alternativa escrita se guarda y se asocia a la reserva y a la cuenta.",
  );
  await click("Abrir reserva");
  await p.getByRole("heading", { name: "Reserva en ruta" }).waitFor();
  await p.getByLabel("Verifiqué las piezas y ambos cobros.").check();
  await click("Confirmar entrega");
  await p
    .getByText("Entrega confirmada en el servicio.", { exact: false })
    .waitFor();
  assert.equal(
    (await call("/reservas/" + res.id, c.token)).datos.reserva.estado,
    "entregada",
  );
  ok(
    "Entrega desde la interfaz móvil: estado real entregada visible para el cliente.",
  );
  await shot("05-entrega-confirmada");
  await p.getByLabel("Buenas", { exact: true }).fill("1");
  await click("Confirmar recolección");
  await p
    .getByText("Buenas, dañadas y faltantes deben sumar", { exact: false })
    .waitFor();
  assert.equal(
    (await call("/reservas/" + res.id, a.token)).datos.reserva.estado,
    "entregada",
  );
  ok("La validación de piezas evita enviar una suma incompleta.");
  await p.getByLabel("Dañadas", { exact: true }).fill("1");
  await click("Confirmar recolección");
  await p.getByText("Recolección registrada.", { exact: false }).waitFor();
  const final = (await call("/reservas/" + res.id, a.token)).datos.reserva;
  assert.equal(final.estado, "devuelta");
  assert.equal(final.cargoIncidenciasCentavos, 10000);
  assert.equal(
    (await call("/reservas/" + res.id, c.token)).datos.reserva.estado,
    "devuelta",
  );
  ok(
    "Recolección móvil: una buena y una dañada; cargo calculado por el dominio, visible en ambas cuentas.",
  );
  await shot("06-recoleccion-confirmada");
  assert.equal(
    (
      await call("/reservas/" + res.id + "/entrega", c.token, {
        rentaCentavos: res.rentaCentavos,
        depositoCentavos: res.depositoCentavos,
      })
    ).status,
    403,
  );
  ok("La API rechaza operaciones de ruta con token de cliente (403).");
  await click("Recorrido");
  await p.getByLabel("Buscar folio o dirección").fill("Reserva que no existe");
  await p
    .getByText("No hay reservas para este filtro.", { exact: false })
    .waitFor();
  await shot("07-vacio");
  ok("El filtro sin resultados muestra explicación.");
  await p.route("**/reservas", (r) =>
    r.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        ok: false,
        error: { mensaje: "Servicio ocupado" },
      }),
    }),
  );
  await click("Actualizar recorrido");
  await p.getByRole("button", { name: "Reintentar", exact: true }).waitFor();
  await shot("08-error-reintento");
  await p.unroute("**/reservas");
  await click("Reintentar");
  await p.getByRole("heading", { name: "Mi recorrido", exact: true }).waitFor();
  ok("Error 503 simulado: mensaje y reintento recuperan el listado.");
  await click("Evidencias locales");
  await context.setOffline(true);
  await p
    .getByText("Dos piezas completas; sin daños visibles antes de la salida.", {
      exact: true,
    })
    .waitFor();
  ok("La evidencia guardada sigue accesible sin red en la sesión abierta.");
  await context.setOffline(false);
  await click("Salir");
  await p
    .getByRole("heading", { name: "Entrar al recorrido", exact: true })
    .waitFor();
  await p.reload();
  await login("admin@example.test", process.env.SEED_ADMIN_PASSWORD);
  await p.getByRole("heading", { name: "Mi recorrido", exact: true }).waitFor();
  await click("Evidencias locales");
  await p
    .getByText("Dos piezas completas; sin daños visibles antes de la salida.", {
      exact: true,
    })
    .waitFor();
  ok(
    "Las notas persisten tras recargar y volver a autenticar la misma cuenta.",
  );
  await p.route("**/reservas", (r) =>
    r.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ ok: false, error: { mensaje: "Token inválido" } }),
    }),
  );
  await click("Recorrido");
  await p
    .getByRole("heading", { name: "Entrar al recorrido", exact: true })
    .waitFor();
  assert.equal(
    await p.getByRole("button", { name: "Recorrido", exact: true }).count(),
    0,
  );
  ok("Un 401 de la sesión vigente elimina el acceso operativo.");
  await p.unroute("**/reservas");
  assert.deepEqual(errores, []);
  ok("Sin errores JavaScript en el recorrido probado.");
  await writeFile(
    ev + "/verificacion-web.json",
    JSON.stringify(
      {
        fecha: hoy,
        origen: "Chrome con viewport móvil; no es evidencia de aparato físico",
        resultados,
        errores,
        reserva: res.id,
        simulado: [
          "Respuesta HTTP 503",
          "Respuesta HTTP 401",
          "Desconexión del navegador",
        ],
        real: "Autenticación, permisos HTTP, entrega, recolección y persistencia web",
      },
      null,
      2,
    ),
  );
} finally {
  await browser.close();
  const actual = (await call("/reservas/" + res.id, a.token)).datos?.reserva;
  if (actual?.estado === "apartada")
    await call("/reservas/" + res.id + "/cancelacion", a.token, {
      motivo: "Cierre de la prueba automática del móvil",
    });
  await call(
    "/articulos/" + articulo.id,
    a.token,
    { ...articulo, activo: false },
    "PUT",
  );
}
