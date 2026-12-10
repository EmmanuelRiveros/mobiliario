import type {
  Articulo,
  Cotizacion,
  Disponibilidad,
  LineaSolicitud,
  Periodo,
  Reserva,
  Usuario,
} from "../../../src/dominio/modelo";

import {
  credencialGuardada,
  borrarSesion,
  servidor,
  type Sesion,
} from "../sesion/almacen";
export { claveSesion, eventoSesion, type Sesion } from "../sesion/almacen";
export type Filtros = {
  nombre?: string;
  categoria?: string;
  precioMinimoCentavos?: string;
  precioMaximoCentavos?: string;
};
type Solicitud = { periodo: Periodo; lineas: LineaSolicitud[] };
type Credenciales = { correo: string; password: string };
type Registro = Credenciales & Pick<Usuario, "nombre" | "telefono">;

export { ErrorApi } from "../../../compartido/http";
import { crearClienteHttp } from "../../../compartido/http";

function ruta(path: string, query?: Record<string, string>) {
  return query ? path + "?" + new URLSearchParams(query).toString() : path;
}

const pedir = crearClienteHttp({
  base: servidor,
  sesion: credencialGuardada,
  expirar: () => borrarSesion(),
});

export const api = {
  catalogo: (filtros: Filtros, signal?: AbortSignal) =>
    pedir<Articulo[]>(ruta("/articulos", filtros), undefined, signal),
  articulo: (id: string, signal?: AbortSignal) =>
    pedir<Articulo>("/articulos/" + encodeURIComponent(id), undefined, signal),
  disponibilidad: (id: string, periodo: Periodo, signal?: AbortSignal) =>
    pedir<Disponibilidad>(
      ruta("/articulos/" + encodeURIComponent(id) + "/disponibilidad", {
        ...periodo,
      }),
      undefined,
      signal,
    ),
  cotizar: (datos: Solicitud, signal?: AbortSignal) =>
    pedir<Cotizacion>("/cotizaciones", datos, signal),
  entrar: (datos: Credenciales) =>
    pedir<Sesion>("/sesiones", datos, undefined, true),
  registrar: (datos: Registro) =>
    pedir<Usuario>("/usuarios", datos, undefined, true),
  confirmar: (datos: Solicitud & { direccionEntrega: string }) =>
    pedir<Reserva>("/reservas", datos),
  reservas: (signal?: AbortSignal) =>
    pedir<Reserva[]>("/reservas", undefined, signal),
  reserva: (id: string, signal?: AbortSignal) =>
    pedir<{ reserva: Reserva; cliente: Usuario }>(
      "/reservas/" + encodeURIComponent(id),
      undefined,
      signal,
    ),
  cancelar: (id: string, motivo: string) =>
    pedir<Reserva>(
      "/reservas/" + encodeURIComponent(id) + "/solicitudes-cancelacion",
      { motivo },
    ),
};
