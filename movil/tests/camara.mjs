import { chromium } from "playwright";
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
process.chdir(fileURLToPath(new URL("../../", import.meta.url)));
const b = await chromium.launch({ channel: "chrome", headless: true });
try {
  const p = await b.newPage();
  await p.goto("http://localhost:5180");
  const resultados = await p.evaluate(async () => {
    const { fotografiar } = await import("/src/dispositivo.ts");
    const r = [];
    const permiso = { camera: "granted", photos: "denied" };
    const normal = () => ({
      checkPermissions: async () => permiso,
      requestPermissions: async () => permiso,
      getPhoto: async () => ({ base64String: "ZGVtbw==", format: "jpeg" }),
    });
    async function fallo(nombre, c, nativa, fragmento) {
      try {
        await fotografiar(c, nativa);
        throw Error("No se rechazó " + nombre);
      } catch (e) {
        if (!e.message.includes(fragmento)) throw e;
        r.push(nombre);
      }
    }
    await fallo(
      "Navegador sin capacidad nativa: alternativa explícita",
      normal(),
      false,
      "nota escrita",
    );
    const denegada = normal();
    let pidio = false;
    denegada.checkPermissions = async () => ({
      camera: "prompt",
      photos: "denied",
    });
    denegada.requestPermissions = async () => {
      pidio = true;
      return { camera: "denied", photos: "denied" };
    };
    denegada.getPhoto = async () => {
      throw Error("No debe abrirse sin permiso");
    };
    await fallo(
      "Permiso rechazado: aviso y alternativa, sin abrir cámara",
      denegada,
      true,
      "No autorizaste",
    );
    if (!pidio) throw Error("Falta solicitud en contexto");
    const cancelada = normal();
    cancelada.getPhoto = async () => {
      throw Error("User cancelled photos app");
    };
    await fallo(
      "Cancelación: aviso recuperable",
      cancelada,
      true,
      "Se canceló",
    );
    const ausente = normal();
    ausente.getPhoto = async () => {
      throw Error("No camera activity");
    };
    await fallo(
      "Cámara ausente: alternativa escrita",
      ausente,
      true,
      "nota escrita",
    );
    const vacia = normal();
    vacia.getPhoto = async () => ({ format: "jpeg" });
    await fallo(
      "Respuesta sin imagen: no se presenta una foto inexistente",
      vacia,
      true,
      "No se pudo",
    );
    const permisosFallan = normal();
    permisosFallan.checkPermissions = async () => {
      throw Error("Permission API unavailable");
    };
    await fallo(
      "Falla al consultar permiso: no se cae la captura",
      permisosFallan,
      true,
      "nota escrita",
    );
    const conFoto = await fotografiar(normal(), true);
    if (conFoto.imagen !== "ZGVtbw==" || conFoto.formato !== "jpeg")
      throw Error("Foto no conservada");
    r.push("Captura autorizada: retorna imagen y formato");
    return r;
  });
  assert.equal(resultados.length, 7);
  await writeFile(
    "evidencias/avance5/verificacion-camara.json",
    JSON.stringify(
      {
        tipo: "Pruebas aisladas del adaptador con dobles de Camera; no son una prueba en aparato real",
        resultados,
      },
      null,
      2,
    ),
  );
  console.log("Siete casos aislados de cámara pasaron.");
} finally {
  await b.close();
}
