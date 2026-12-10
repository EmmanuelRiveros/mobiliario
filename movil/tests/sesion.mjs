import { chromium } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../..", import.meta.url)));
process.loadEnvFile(".env");
const resultados = [],
  errores = [];
const ok = (m) => {
  resultados.push(m);
  console.log(m);
};
const b = await chromium.launch({ channel: "chrome", headless: true });
const c = await b.newContext(),
  p = await c.newPage();
p.on("pageerror", (e) => errores.push(e.message));
let accesos = 0;
p.on("request", (r) => {
  if (r.method() === "POST" && r.url().endsWith("/sesiones")) accesos++;
});
async function heading(nombre) {
  await p.getByRole("heading", { name: nombre, exact: true }).waitFor();
}
async function login() {
  await heading("Entrar al recorrido");
  await p.getByLabel("Correo", { exact: true }).fill("admin@example.test");
  await p
    .getByLabel("Contraseña", { exact: true })
    .fill(process.env.SEED_ADMIN_PASSWORD);
  await p.getByRole("button", { name: "Entrar", exact: true }).click();
  await heading("Mi recorrido");
}
try {
  await p.goto("http://localhost:5180");
  await login();
  ok("Acceso real con cuenta de personal.");
  await p
    .getByRole("button", { name: "Evidencias locales", exact: true })
    .click();
  await p.getByRole("button", { name: "Conexión", exact: true }).click();
  await heading("Conexión al servicio");
  await p.getByRole("button", { name: "Volver", exact: true }).click();
  await heading("Mi recorrido");
  ok("Evidencias, Conexión y Volver conservan la sesión.");
  await p.getByRole("button", { name: "Conexión", exact: true }).click();
  await p
    .getByRole("button", { name: "Guardar conexión", exact: true })
    .click();
  await heading("Mi recorrido");
  assert.match(await p.locator("main").innerText(), /Tu sesión sigue activa/);
  ok("Guardar la misma dirección del servicio conserva el acceso.");
  await p.evaluate(() => {
    location.hash = "/entrar";
  });
  await heading("Mi recorrido");
  assert.equal(
    await p
      .getByRole("heading", { name: "Entrar al recorrido", exact: true })
      .count(),
    0,
  );
  ok("La ruta de acceso no muestra un formulario mientras existe sesión.");
  await p
    .getByRole("button", { name: "Abrir reserva", exact: true })
    .first()
    .click();
  await p
    .getByRole("button", { name: "Tomar fotografía", exact: true })
    .click();
  await p.locator("#estado-camara").getByRole("alert").waitFor();
  assert.equal(
    await p.getByRole("button", { name: "Salir", exact: true }).count(),
    1,
  );
  await p
    .getByRole("button", { name: "← Volver al recorrido", exact: true })
    .click();
  await heading("Mi recorrido");
  assert.equal(accesos, 1);
  ok(
    "Abrir una reserva y la alternativa de cámara del navegador no exigen otro acceso.",
  );
  await p.getByRole("button", { name: "Conexión", exact: true }).click();
  await p.getByLabel("Dirección del servicio").fill("http://127.0.0.1:3001");
  await p
    .getByRole("button", { name: "Guardar conexión", exact: true })
    .click();
  await heading("Entrar al recorrido");
  ok("Cambiar de servicio cierra la sesión deliberadamente.");
  await login();
  await p.getByRole("button", { name: "Salir", exact: true }).click();
  await p.evaluate(() => {
    location.hash = "/reservas";
  });
  await heading("Entrar al recorrido");
  ok("Salir impide volver al recorrido sin autenticación.");
  await login();
  await p.reload();
  await heading("Entrar al recorrido");
  ok(
    "La recarga completa elimina la sesión en memoria, comportamiento documentado.",
  );
  await login();
  await p.route("**/reservas", (r) =>
    r.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({
        error: { codigo: "NO_AUTORIZADO", mensaje: "Credencial no válida" },
      }),
    }),
  );
  await p.getByRole("button", { name: "Recorrido", exact: true }).click();
  await heading("Entrar al recorrido");
  ok("Un 401 simulado del servicio retira el acceso.");
  assert.deepEqual(errores, []);
  ok("Sin errores JavaScript durante la revisión.");
} finally {
  await fs.mkdir(".tmp/sesiones", { recursive: true });
  await fs.writeFile(
    ".tmp/sesiones/movil.json",
    JSON.stringify(
      {
        resultados,
        errores,
        datosDeNegocioModificados: false,
        entorno:
          "Navegador aislado con API real; no sustituye la prueba del APK en teléfono",
        simulado: ["Rechazo HTTP 401"],
        camara:
          "Alternativa del navegador, sin captura ni acceso a fotos personales",
      },
      null,
      2,
    ),
  );
  await b.close();
}
