import { chromium } from "playwright";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
const front = "http://localhost:5173",
  backend =
    process.env.TEST_API_URL ??
    "http://127.0.0.1:" + (process.env.PORT ?? "3000"),
  evid = "evidencias/avance4";
await fs.mkdir(evid, { recursive: true });
const results = [];
const ok = (t) => {
  results.push(t);
  console.log(t);
};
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
assert(
  admin?.token,
  "No fue posible entrar con el administrador de la siembra",
);
const client = (
  await call("/sesiones", null, "POST", {
    correo: "cliente@example.test",
    password: process.env.SEED_CLIENT_PASSWORD,
  })
).datos;
assert(client?.token);
assert.equal((await call("/inventario")).status, 401);
assert.equal((await call("/inventario", client.token)).status, 403);
ok("API: inventario rechazado sin sesión (401) y con rol cliente (403).");
const b = await chromium.launch({ channel: "chrome", headless: true });
const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
async function shot(n) {
  await p.screenshot({
    path: evid + "/" + n + ".png",
    fullPage: true,
    animations: "disabled",
  });
}
async function login(correo, password) {
  await p.locator("#f-correo").fill(correo);
  await p.locator("#f-password").fill(password);
  await p.getByRole("button", { name: "Entrar", exact: true }).click();
}
let caso = {};
try {
  await p.goto(front + "/reservas");
  await p.waitForURL("**/entrar?**");
  await p.getByRole("heading", { name: "Entrar a administración" }).waitFor();
  await shot("01-acceso-sin-sesion");
  ok("Rutas protegidas redirigen a Entrar sin mostrar reservas.");
  await login("cliente@example.test", process.env.SEED_CLIENT_PASSWORD);
  await p
    .getByRole("alert")
    .filter({ hasText: "Solo administración" })
    .waitFor();
  assert.equal(
    await p.getByRole("link", { name: "Inventario", exact: true }).count(),
    0,
  );
  ok(
    "El panel rechaza la sesión de un cliente y no muestra opciones administrativas.",
  );
  await login("admin@example.test", process.env.SEED_ADMIN_PASSWORD);
  await p.waitForURL("**/reservas");
  await p.getByRole("heading", { name: "Reservas", exact: true }).waitFor();
  await p.getByRole("link", { name: "Artículos", exact: true }).click();
  await p
    .getByRole("link", { name: "Registrar artículo", exact: true })
    .click();
  await p.getByRole("button", { name: "Guardar", exact: true }).click();
  await p.getByText("Completa este campo.", { exact: true }).first().waitFor();
  await shot("02-validacion-articulo");
  ok(
    "Formulario muestra errores junto a los campos y no guarda datos incompletos.",
  );
  const usados = (await call("/inventario", admin.token)).datos;
  const nombre =
    [
      "Mesa de recuerdos",
      "Mesa de bienvenida",
      "Mesa auxiliar de recepción",
      "Mesa de registro de invitados",
      "Mesa de apoyo del salón",
      "Mesa de centro para eventos",
    ].find(
      (n) => !usados.some((a) => a.nombre === n || a.nombre === n + " nogal"),
    ) ?? "Mesa auxiliar del jardín";
  for (const [k, v] of Object.entries({
    nombre,
    descripcion:
      "Mesa de apoyo para recibir invitados, colocar recuerdos o montar una mesa de bienvenida.",
    categoria: "Mesas",
    fotografias: "docs/imagenes/mesa.svg",
    precio: "150.00",
    dano: "80.00",
    reposicion: "800.00",
    total: "12",
  }))
    await p.locator("#f-" + k).fill(v);
  await p.getByRole("button", { name: "Guardar", exact: true }).click();
  await p.waitForURL(/\/catalogo\/A[^/]+\?guardado=1/);
  await p.getByRole("heading", { name: nombre, exact: true }).waitFor();
  const id = new URL(p.url()).pathname.split("/").at(-1);
  caso = { articuloId: id, nombre, clienteId: client.usuario.id };
  await fs.writeFile(".tmp/avance4/caso.json", JSON.stringify(caso, null, 2));
  ok("Alta del artículo desde el formulario y detalle confirmado.");
  const portal = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  await portal.goto(
    "http://localhost:5174/catalogo?nombre=" + encodeURIComponent(nombre),
  );
  await portal.getByRole("link", { name: nombre, exact: true }).waitFor();
  await portal.screenshot({
    path: evid + "/04-alta-en-portal.png",
    fullPage: true,
  });
  ok("El alta aparece en el portal React usando el mismo servicio y MySQL.");
  await p.getByRole("link", { name: "Editar datos", exact: true }).click();
  await p.locator("#f-nombre").fill(nombre + " nogal");
  await p.locator("#f-precio").fill("180.00");
  await p.getByRole("button", { name: "Guardar", exact: true }).click();
  await p.waitForURL(/\/catalogo\/A[^/]+\?guardado=1/);
  await p
    .getByRole("heading", { name: nombre + " nogal", exact: true })
    .waitFor();
  await portal.reload();
  await portal
    .getByRole("link", { name: nombre + " nogal", exact: true })
    .waitFor();
  await portal.getByText("$180.00", { exact: true }).waitFor();
  await portal.screenshot({
    path: evid + "/05-edicion-en-portal.png",
    fullPage: true,
  });
  caso.nombre = nombre + " nogal";
  await fs.writeFile(".tmp/avance4/caso.json", JSON.stringify(caso, null, 2));
  ok(
    "Edición de nombre y precio reflejada en el portal sin modificar la base de datos.",
  );
  p.once("dialog", (d) => d.accept());
  await p
    .getByRole("button", { name: "Desactivar artículo", exact: true })
    .click();
  await p.getByText("Inactivo", { exact: true }).waitFor();
  await portal.reload();
  await portal
    .getByRole("heading", { name: "No encontramos artículos" })
    .waitFor();
  ok(
    "Desactivación desde el panel retira el artículo del portal y conserva la ficha administrativa.",
  );
  await p.goto(front + "/catalogo/nuevo");
  await p.locator("#f-nombre").fill("Cambio sin guardar");
  p.once("dialog", (d) => d.dismiss());
  await p.getByRole("link", { name: "Resumen", exact: true }).click();
  assert(new URL(p.url()).pathname === "/catalogo/nuevo");
  p.once("dialog", (d) => d.accept());
  await p.getByRole("link", { name: "Resumen", exact: true }).click();
  await p.waitForURL("**/resumen");
  ok("CanDeactivate permite quedarse o descartar un formulario modificado.");
  await p.goto(front + "/catalogo/no-existe");
  await p
    .getByRole("heading", { name: "No encontrado", exact: true })
    .waitFor();
  await shot("06-no-encontrado");
  ok("Identificador inexistente muestra pantalla de no encontrado.");
  await p.getByRole("button", { name: "Cerrar sesión", exact: true }).click();
  await p.waitForURL("**/entrar");
  assert.equal(
    await p.getByRole("link", { name: "Inventario", exact: true }).count(),
    0,
  );
  ok(
    "Cerrar sesión elimina las opciones y abandona inmediatamente la pantalla protegida.",
  );
  assert.deepEqual(errors, []);
  ok("Sin errores JavaScript en el recorrido.");
} catch (e) {
  await shot("fallo-recorrido");
  throw e;
} finally {
  await fs.writeFile(
    ".tmp/avance4/pruebas-catalogo.json",
    JSON.stringify({ resultados: results, errores: errors, caso }, null, 2),
  );
  await b.close();
}
