import { Capacitor } from "@capacitor/core";
import { Camera, CameraSource, CameraResultType } from "@capacitor/camera";
import { Filesystem, Directory, Encoding } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
export type Evidencia = {
  id: string;
  servidor: string;
  usuarioId: string;
  reservaId: string;
  momento: string;
  fecha: string;
  nota: string;
  imagen?: string;
  formato?: string;
};
const archivo = "mesa-abierta-evidencias.json";
export async function cargar(): Promise<Evidencia[]> {
  try {
    const r = await Filesystem.readFile({
      path: archivo,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
    });
    const a = JSON.parse(String(r.data));
    if (!Array.isArray(a)) throw new Error("Archivo de evidencias no válido.");
    return a;
  } catch (e) {
    const m = String((e as Error)?.message ?? e);
    if (/not exist|not found|does not exist|ENOENT|no such/i.test(m)) return [];
    throw new Error(
      "No se pudieron leer las evidencias de este dispositivo. No se sobrescribirán.",
    );
  }
}
export async function guardar(a: Evidencia[]) {
  await Filesystem.writeFile({
    path: archivo,
    directory: Directory.Data,
    encoding: Encoding.UTF8,
    data: JSON.stringify(a),
  });
}
export async function fotografiar(
  camara: Pick<
    typeof Camera,
    "checkPermissions" | "requestPermissions" | "getPhoto"
  > = Camera,
  nativa = Capacitor.isNativePlatform(),
) {
  if (!nativa)
    throw new Error(
      "La cámara nativa está disponible en la app Android. Aquí puedes registrar una nota escrita.",
    );
  try {
    let p = await camara.checkPermissions();
    if (p.camera !== "granted")
      p = await camara.requestPermissions({ permissions: ["camera"] });
    if (p.camera !== "granted")
      throw new Error(
        "No autorizaste la cámara. Puedes continuar con una nota escrita o habilitar el permiso en Ajustes de Android.",
      );
    const foto = await camara.getPhoto({
      source: CameraSource.Camera,
      resultType: CameraResultType.Base64,
      quality: 65,
      width: 1280,
      height: 1280,
      correctOrientation: true,
      allowEditing: false,
      saveToGallery: false,
    });
    if (!foto.base64String) throw new Error("No se recibió una foto.");
    return { imagen: foto.base64String, formato: foto.format };
  } catch (e) {
    const m = String((e as Error)?.message ?? e);
    if (/cancel/i.test(m))
      throw new Error(
        "Se canceló la foto. Puedes volver a intentarlo o escribir una nota.",
      );
    if (/No autorizaste/.test(m)) throw e;
    throw new Error(
      "No se pudo usar la cámara. Puedes registrar una nota escrita. Revisa el permiso y que haya una aplicación de cámara disponible.",
    );
  }
}
export async function compartir(e: Evidencia) {
  const texto = `Mesa Abierta | ${e.reservaId} | ${e.momento} | ${e.fecha}\n${e.nota}\nEvidencia local del dispositivo. No es un comprobante del servidor.`;
  if (!Capacitor.isNativePlatform())
    throw new Error(
      "Abre la app Android para compartir mediante las aplicaciones del teléfono.",
    );
  let path: string | undefined;
  try {
    if (e.imagen) {
      path = "evidencia-mesa-abierta.jpg";
      const f = await Filesystem.writeFile({
        path,
        directory: Directory.Cache,
        data: e.imagen,
      });
      await Share.share({
        title: "Evidencia de mobiliario",
        text: texto,
        files: [f.uri],
        dialogTitle: "Compartir evidencia",
      });
    } else await Share.share({ title: "Evidencia de mobiliario", text: texto });
  } finally {
    if (path)
      await Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(
        () => {},
      );
  }
}
