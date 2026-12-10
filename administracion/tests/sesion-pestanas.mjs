import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
process.chdir(fileURLToPath(new URL("../..", import.meta.url)));
if (!process.env.SEED_ADMIN_PASSWORD) process.loadEnvFile(".env");
const front = process.env.TEST_PANEL_URL ?? "http://localhost:5173";
const backend =
  process.env.TEST_API_URL ??
  "http://127.0.0.1:" + (process.env.PORT ?? "3001");
const key = "mesa-abierta.administracion",
  resultados = [],
  errores = [];
const ok = (m) => {
  resultados.push(m);
  console.log(m);
};
const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext();
let dialogos = 0;
context.on("page", (p) => {
  p.on("pageerror", (e) => errores.push(e.message));
  p.on("dialog", async (d) => {
    dialogos++;
    await d.dismiss();
  });
});
const p = await context.newPage();
async function acceso(pagina) {
  await pagina.waitForURL("**/entrar**");
  await pagina
    .getByRole("heading", { name: "Entrar a administración", exact: true })
    .waitFor();
  assert.equal(
    await pagina.getByRole("link", { name: "Reservas", exact: true }).count(),
    0,
  );
}
async function login(pagina, cliente = false) {
  await pagina
    .locator("#f-correo")
    .fill(cliente ? "cliente@example.test" : "admin@example.test");
  await pagina
    .locator("#f-password")
    .fill(
      cliente
        ? process.env.SEED_CLIENT_PASSWORD
        : process.env.SEED_ADMIN_PASSWORD,
    );
  await pagina.getByRole("button", { name: "Entrar", exact: true }).click();
}
async function todasFuera(paginas) {
  for (const pagina of paginas) await acceso(pagina);
  assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), null);
}
try {
  await p.goto(front + "/inventario");
  await acceso(p);
  ok("Un enlace protegido sigue requiriendo acceso cuando no hay sesión.");
  await login(p);
  await p.waitForURL("**/inventario");
  await p.getByRole("heading", { name: "Inventario", exact: true }).waitFor();
  const guardada = await p.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)),
    key,
  );
  assert(guardada?.token && guardada.vence > Date.now());
  assert(!("password" in guardada));
  const enlace = p.getByRole("link", { name: "Reservas", exact: true });
  await enlace.evaluate((a) => {
    a.target = "_blank";
    a.rel = "noopener";
  });
  const nueva = context.waitForEvent("page");
  await enlace.click({ modifiers: ["Control"] });
  const segunda = await nueva;
  assert.equal(await segunda.evaluate(() => window.opener === null), true);
  await segunda.waitForURL("**/reservas");
  await segunda
    .getByRole("heading", { name: "Reservas", exact: true })
    .waitFor();
  ok("Abrir una sección en otra pestaña sin opener conserva la sesión.");
  const tercera = await context.newPage();
  await tercera.goto(front + "/catalogo");
  await tercera
    .getByRole("heading", { name: "Artículos", exact: true })
    .waitFor();
  ok(
    "Una pestaña independiente que abre el panel recupera la sesión compartida.",
  );
  await segunda.reload();
  await segunda
    .getByRole("heading", { name: "Reservas", exact: true })
    .waitFor();
  assert.equal(
    await segunda.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)).vence,
      key,
    ),
    guardada.vence,
  );
  ok("Recargar otra pestaña mantiene la sesión sin extender su vencimiento.");
  await tercera.goto(front + "/catalogo/nuevo");
  await tercera.locator("#f-nombre").fill("Borrador de prueba sin guardar");
  await p.getByRole("button", { name: "Cerrar sesión", exact: true }).click();
  await todasFuera([p, segunda, tercera]);
  assert.equal(dialogos, 0);
  ok(
    "Cerrar sesión sale de las tres pestañas, incluso de un formulario con cambios sin guardar.",
  );
  await login(p);
  await p.waitForURL("**/resumen");
  await segunda.waitForURL("**/resumen");
  await tercera.waitForURL("**/resumen");
  ok("Iniciar sesión también actualiza las pestañas que estaban en el acceso.");
  // Dos credenciales emitidas en distintos segundos permiten simular una respuesta vieja.
  await new Promise((r) => setTimeout(r, 1100));
  let liberar, inicio;
  const pendiente = new Promise((r) => (liberar = r)),
    iniciada = new Promise((r) => (inicio = r));
  await p.route(backend + "/inventario", async (r) => {
    inicio();
    await pendiente;
    await r.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({
        ok: false,
        error: {
          codigo: "CREDENCIAL_ANTERIOR",
          mensaje: "Respuesta antigua simulada",
        },
      }),
    });
  });
  await p.getByRole("link", { name: "Artículos", exact: true }).click();
  await iniciada;
  const tokenAnterior = await segunda.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)).token,
    key,
  );
  await segunda.goto(front + "/entrar");
  await login(segunda);
  await segunda.waitForURL("**/resumen");
  const tokenNuevo = await segunda.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)).token,
    key,
  );
  assert.notEqual(tokenNuevo, tokenAnterior);
  liberar();
  await p
    .getByRole("alert")
    .filter({ hasText: "Respuesta antigua simulada" })
    .waitFor();
  await p.unroute(backend + "/inventario");
  await p.getByRole("link", { name: "Inventario", exact: true }).click();
  await p.getByRole("heading", { name: "Inventario", exact: true }).waitFor();
  assert.equal(
    await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).token, key),
    tokenNuevo,
  );
  ok(
    "Un 401 retrasado de la sesión anterior no cierra la nueva sesión abierta en otra pestaña.",
  );
  await p.evaluate((k) => {
    const d = JSON.parse(localStorage.getItem(k));
    d.vence = Date.now() - 1;
    localStorage.setItem(k, JSON.stringify(d));
  }, key);
  await todasFuera([p, segunda, tercera]);
  ok(
    "El vencimiento compartido elimina el acceso y la credencial en todas las pestañas.",
  );
  await p.evaluate(({ k, d }) => sessionStorage.setItem(k, JSON.stringify(d)), {
    k: key,
    d: guardada,
  });
  await p.reload();
  await acceso(p);
  assert.equal(await p.evaluate((k) => sessionStorage.getItem(k), key), null);
  ok("Una copia antigua por pestaña no restaura una sesión que ya se cerró.");
  await login(p, true);
  await p
    .getByRole("alert")
    .filter({ hasText: "Esta cuenta es de cliente" })
    .waitFor();
  assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), null);
  ok("Una cuenta cliente no puede crear una sesión administrativa compartida.");
  await login(p);
  await p.waitForURL("**/resumen");
  await segunda.waitForURL("**/resumen");
  let noAutorizada = false;
  p.on("response", (r) => {
    if (r.url() === backend + "/usuarios/me" && r.status() === 401)
      noAutorizada = true;
  });
  await p.evaluate((k) => {
    const d = JSON.parse(localStorage.getItem(k));
    d.token = d.token.slice(0, -8) + "alterado";
    localStorage.setItem(k, JSON.stringify(d));
  }, key);
  await p.reload();
  await todasFuera([p, segunda, tercera]);
  assert(noAutorizada);
  ok(
    "El backend rechaza con 401 un JWT alterado y se cierran las otras pestañas.",
  );
  assert.deepEqual(errores, []);
  assert.equal(dialogos, 0);
  ok(
    "Sin errores JavaScript ni confirmaciones que bloqueen el cierre compartido.",
  );
} finally {
  await fs.mkdir(".tmp/avance4", { recursive: true });
  await fs.writeFile(
    ".tmp/avance4/prueba-sesion-pestanas.json",
    JSON.stringify(
      {
        resultados,
        errores,
        simulado: [
          "401 retrasado de una petición anterior",
          "Vencimiento de la fecha local compartida",
        ],
        real: [
          "Acceso al perfil y a las secciones mediante la API",
          "Rechazo HTTP 401 de un JWT alterado",
          "Inicio de sesión de administrador y rechazo de cliente",
        ],
        datosDeNegocioModificados: false,
      },
      null,
      2,
    ),
  );
  await browser.close();
}
