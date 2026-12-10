import { chromium } from "playwright";
import { fileURLToPath } from "node:url";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
process.chdir(fileURLToPath(new URL("../..", import.meta.url)));
if (!process.env.SEED_CLIENT_PASSWORD) process.loadEnvFile(".env");
const front = "http://localhost:5174",
  backend = "http://127.0.0.1:" + (process.env.PORT ?? "3001"),
  key = "mesa-abierta.sesion";
const resultados = [],
  errores = [];
const ok = (m) => {
  resultados.push(m);
  console.log(m);
};
const b = await chromium.launch({ channel: "chrome", headless: true }),
  c = await b.newContext();
c.on("page", (p) => p.on("pageerror", (e) => errores.push(e.message)));
const p = await c.newPage();
async function login(pg, admin = false) {
  await pg
    .getByLabel("Correo", { exact: true })
    .fill(admin ? "admin@example.test" : "cliente@example.test");
  await pg
    .getByLabel("Contraseña", { exact: true })
    .fill(
      admin
        ? process.env.SEED_ADMIN_PASSWORD
        : process.env.SEED_CLIENT_PASSWORD,
    );
  await pg.getByRole("button", { name: "Entrar", exact: true }).click();
}
async function dentro(pg) {
  await pg.getByRole("button", { name: "Salir", exact: true }).waitFor();
  assert.equal(
    await pg
      .getByRole("heading", { name: "Entra a tu cuenta", exact: true })
      .count(),
    0,
  );
}
async function fuera(pg) {
  await pg.getByRole("link", { name: "Entrar", exact: true }).waitFor();
  assert.equal(
    await pg.getByRole("button", { name: "Salir", exact: true }).count(),
    0,
  );
  assert.equal(
    await pg
      .getByRole("heading", { name: "Mis reservas", exact: true })
      .count(),
    0,
  );
}
try {
  await p.goto(front + "/mis-reservas");
  await p
    .getByRole("heading", { name: "Entra a tu cuenta", exact: true })
    .waitFor();
  ok("Las reservas siguen protegidas cuando no hay sesión.");
  await login(p);
  await p.getByRole("heading", { name: "Mis reservas", exact: true }).waitFor();
  await dentro(p);
  const original = await p.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)),
    key,
  );
  assert(original.vence > Date.now());
  assert(!("password" in original));
  const link = p.getByRole("link", { name: "Mis reservas", exact: true });
  await link.evaluate((a) => (a.rel = "noopener"));
  const creada = c.waitForEvent("page");
  await link.click({ modifiers: ["Control"] });
  const segunda = await creada;
  assert(await segunda.evaluate(() => window.opener === null));
  await segunda
    .getByRole("heading", { name: "Mis reservas", exact: true })
    .waitFor();
  await dentro(segunda);
  ok(
    "Abrir Mis reservas en otra pestaña sin opener conserva la sesión de cliente.",
  );
  const tercera = await c.newPage();
  await tercera.goto(front + "/mis-reservas");
  await tercera
    .getByRole("heading", { name: "Mis reservas", exact: true })
    .waitFor();
  await dentro(tercera);
  ok(
    "Abrir directamente el portal en una pestaña independiente conserva el acceso.",
  );
  await segunda.reload();
  await dentro(segunda);
  assert.equal(
    await segunda.evaluate(
      (k) => JSON.parse(localStorage.getItem(k)).vence,
      key,
    ),
    original.vence,
  );
  ok("Recargar no reinicia el plazo de la sesión.");
  const panel = await c.newPage();
  await panel.goto("http://localhost:5173/entrar");
  await panel.locator("#f-correo").fill("admin@example.test");
  await panel.locator("#f-password").fill(process.env.SEED_ADMIN_PASSWORD);
  await panel.getByRole("button", { name: "Entrar", exact: true }).click();
  await panel.waitForURL("**/resumen");
  await p.getByRole("button", { name: "Salir", exact: true }).click();
  for (const pg of [p, segunda, tercera]) await fuera(pg);
  assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), null);
  await panel
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .waitFor();
  ok(
    "Salir del portal cierra sus tres pestañas y conserva la sesión independiente del administrador.",
  );
  await p.goto(front + "/entrar");
  await login(p);
  for (const pg of [p, segunda, tercera]) await dentro(pg);
  ok("Iniciar sesión actualiza las otras pestañas que quedaron en el acceso.");
  const copia = await p.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)),
    key,
  );
  await p.evaluate((k) => {
    const d = JSON.parse(localStorage.getItem(k));
    d.vence = Date.now() - 1;
    localStorage.setItem(k, JSON.stringify(d));
  }, key);
  for (const pg of [p, segunda, tercera]) await fuera(pg);
  assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), null);
  ok("El vencimiento compartido retira el acceso y elimina la credencial.");
  await p.evaluate(({ k, d }) => sessionStorage.setItem(k, JSON.stringify(d)), {
    k: key,
    d: copia,
  });
  await p.reload();
  await fuera(p);
  assert.equal(await p.evaluate((k) => sessionStorage.getItem(k), key), null);
  ok(
    "Una copia antigua de sessionStorage no vuelve a iniciar una sesión cerrada.",
  );
  await p.goto(front + "/entrar");
  await login(p, true);
  await p
    .getByRole("alert")
    .filter({ hasText: "Este portal es para cuentas de cliente" })
    .waitFor();
  assert.equal(await p.evaluate((k) => localStorage.getItem(k), key), null);
  ok("La cuenta administradora no crea una sesión de cliente.");
  await login(p);
  await dentro(p);
  await p.goto(front + "/mis-reservas");
  let real401 = false;
  p.on("response", (r) => {
    if (r.url() === backend + "/reservas" && r.status() === 401) real401 = true;
  });
  await p.evaluate((k) => {
    const d = JSON.parse(localStorage.getItem(k));
    d.token = d.token.slice(0, -8) + "alterado";
    localStorage.setItem(k, JSON.stringify(d));
  }, key);
  await p.reload();
  for (const pg of [p, segunda, tercera]) await fuera(pg);
  assert(real401);
  ok(
    "Un JWT alterado recibe 401 del backend real y cierra todas las pestañas del portal.",
  );
  await panel
    .getByRole("button", { name: "Cerrar sesión", exact: true })
    .waitFor();
  ok("El cierre por 401 del cliente no afecta al panel administrativo.");
  assert.deepEqual(errores, []);
  ok("Sin errores JavaScript en la regresión del portal.");
} finally {
  await fs.mkdir(".tmp/sesiones", { recursive: true });
  await fs.writeFile(
    ".tmp/sesiones/portal.json",
    JSON.stringify(
      {
        resultados,
        errores,
        simulado: ["Vencimiento local de la credencial"],
        real: [
          "Autenticación de cliente",
          "Peticiones de reservas y rechazo 401",
          "Sincronización entre pestañas y separación del panel",
        ],
        datosDeNegocioModificados: false,
      },
      null,
      2,
    ),
  );
  await b.close();
}
