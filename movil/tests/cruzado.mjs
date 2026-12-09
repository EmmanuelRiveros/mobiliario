import { chromium } from "playwright";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
process.chdir(fileURLToPath(new URL("../../", import.meta.url)));
process.loadEnvFile(".env");
const resultado = JSON.parse(
  await readFile("evidencias/avance5/verificacion-web.json", "utf8"),
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const errores = [];
try {
  const admin = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  admin.on("pageerror", (e) => errores.push(e.message));
  await admin.goto("http://localhost:5173/entrar");
  await admin.locator("#f-correo").fill("admin@example.test");
  await admin.locator("#f-password").fill(process.env.SEED_ADMIN_PASSWORD);
  await admin.getByRole("button", { name: "Entrar", exact: true }).click();
  await admin.waitForURL("**/resumen");
  await admin.goto("http://localhost:5173/reservas/" + resultado.reserva);
  await admin.getByText("devuelta", { exact: true }).waitFor();
  await admin
    .getByText("Salón Los Naranjos, puerta principal", { exact: true })
    .waitFor();
  await admin.screenshot({
    path: "evidencias/avance5/09-cambio-en-panel.png",
    fullPage: true,
  });
  const cliente = await browser.newPage({
    viewport: { width: 1440, height: 1000 },
  });
  cliente.on("pageerror", (e) => errores.push(e.message));
  await cliente.goto("http://localhost:5174/entrar");
  await cliente
    .getByLabel("Correo", { exact: true })
    .fill("cliente@example.test");
  await cliente
    .getByLabel("Contraseña", { exact: true })
    .fill(process.env.SEED_CLIENT_PASSWORD);
  await cliente.getByRole("button", { name: "Entrar", exact: true }).click();
  await cliente.waitForURL("**/catalogo");
  await cliente.goto("http://localhost:5174/mis-reservas/" + resultado.reserva);
  await cliente.getByText("devuelta", { exact: true }).waitFor();
  await cliente
    .getByText("Salón Los Naranjos, puerta principal", { exact: false })
    .waitFor();
  await cliente.screenshot({
    path: "evidencias/avance5/10-cambio-en-portal.png",
    fullPage: true,
  });
  assert.deepEqual(errores, []);
  await writeFile(
    "evidencias/avance5/verificacion-cruzada.json",
    JSON.stringify(
      {
        reserva: resultado.reserva,
        panel:
          "La interfaz Angular muestra Devuelta después de la operación móvil.",
        portal:
          "La interfaz React muestra devuelta para la misma reserva del cliente.",
        errores,
      },
      null,
      2,
    ),
  );
  console.log(
    "Panel y portal muestran la misma reserva devuelta; sin errores JavaScript.",
  );
} finally {
  await browser.close();
}
