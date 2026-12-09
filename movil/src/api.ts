import { crearClienteHttp } from "../../compartido/http";
import type {
  Reserva,
  Usuario,
  ResultadoPiezas,
} from "../../src/dominio/modelo";
export type Sesion = {
  usuario: Usuario;
  token: string;
  expiraEnSegundos: number;
};
export let base = "";
let sesion: Sesion | null = null;
let vence = 0;
let temporizador: ReturnType<typeof setTimeout>;
export function configurar(url: string) {
  const u = new URL(url);
  if (
    !["http:", "https:"].includes(u.protocol) ||
    u.username ||
    u.password ||
    u.search ||
    u.hash
  )
    throw new Error(
      "Escribe una dirección HTTP o HTTPS sin credenciales ni parámetros.",
    );
  base = url.trim().replace(/\/+$/, "");
}
export function usuario() {
  return sesion?.usuario ?? null;
}
export function salir(mensaje = "Sesión cerrada.") {
  sesion = null;
  vence = 0;
  clearTimeout(temporizador);
  window.dispatchEvent(
    new CustomEvent("sesion-finalizada", { detail: mensaje }),
  );
}
const pedir = crearClienteHttp({
  base: () => base,
  sesion: () => {
    if (sesion && Date.now() >= vence) {
      salir("La sesión expiró. Vuelve a entrar.");
    }
    return sesion ? JSON.stringify(sesion) : null;
  },
  expirar: () => salir("La credencial ya no es válida. Vuelve a entrar."),
});
export const api = {
  async entrar(correo: string, password: string) {
    const d = await pedir<Sesion>(
      "/sesiones",
      { correo, password },
      undefined,
      true,
    );
    if (d.usuario.rol !== "administrador")
      throw new Error(
        "Esta app es para el personal. Usa una cuenta de administrador.",
      );
    sesion = d;
    vence = Date.now() + d.expiraEnSegundos * 1000;
    clearTimeout(temporizador);
    temporizador = setTimeout(
      () => salir("La sesión expiró. Vuelve a entrar."),
      d.expiraEnSegundos * 1000,
    );
    return d.usuario;
  },
  verificar: () => pedir<Usuario>("/usuarios/me"),
  reservas: () => pedir<Reserva[]>("/reservas"),
  reserva: (id: string) =>
    pedir<{ reserva: Reserva; cliente: Usuario }>(
      "/reservas/" + encodeURIComponent(id),
    ),
  entrega: (r: Reserva) =>
    pedir<Reserva>("/reservas/" + encodeURIComponent(r.id) + "/entrega", {
      rentaCentavos: r.rentaCentavos,
      depositoCentavos: r.depositoCentavos,
    }),
  recoleccion: (id: string, piezas: ResultadoPiezas[]) =>
    pedir<{ reserva: Reserva; depositoLiberableCentavos: number }>(
      "/reservas/" + encodeURIComponent(id) + "/recoleccion",
      { piezas },
    ),
};
