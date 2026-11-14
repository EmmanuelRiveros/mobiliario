import type { Articulo, Cotizacion, Disponibilidad, LineaSolicitud, Periodo, Reserva, Usuario } from '../../../src/dominio/modelo';

type Sobre<T> = { ok: true; datos: T } | { ok: false; error: { codigo: string; mensaje: string } };
export type Sesion = { usuario: Usuario; token: string; expiraEnSegundos: number };
export type Filtros = { nombre?: string; categoria?: string; precioMinimoCentavos?: string; precioMaximoCentavos?: string };
type Solicitud = { periodo: Periodo; lineas: LineaSolicitud[] };
type Credenciales = { correo: string; password: string };
type Registro = Credenciales & Pick<Usuario, 'nombre' | 'telefono'>;

export const claveSesion = 'mesa-abierta.sesion';
export const eventoSesion = 'mesa-abierta:sesion-expirada';
export class ErrorApi extends Error {
  constructor(message: string, public readonly estado: number) { super(message); }
}

function ruta(path: string, query?: Record<string, string>) {
  return query ? path + '?' + new URLSearchParams(query).toString() : path;
}

async function pedir<T>(path: string, body?: unknown, signal?: AbortSignal, acceso = false): Promise<T> {
  const base = import.meta.env.VITE_API_URL?.trim().replace(/\/+$/, '');
  if (!base) throw new ErrorApi('Configura la dirección del servicio para continuar.', 0);
  const guardada = sessionStorage.getItem(claveSesion);
  let token: string | undefined;
  try { token = guardada ? (JSON.parse(guardada) as Sesion).token : undefined; } catch { /* Sesión dañada. */ }
  const headers = new Headers();
  if (body !== undefined) headers.set('Content-Type', 'application/json');
  if (token && !acceso) headers.set('Authorization', 'Bearer ' + token);
  let respuesta: Response;
  try {
    const limite = AbortSignal.timeout(8000);
    respuesta = await fetch(base + path, {
      method: body === undefined ? 'GET' : 'POST',
      headers, body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, limite]) : limite,
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ErrorApi('No pudimos conectar con el servicio. Intenta de nuevo en unos momentos.', 0);
  }
  if (respuesta.status === 401 && token && !acceso && sessionStorage.getItem(claveSesion) === guardada) {
    sessionStorage.removeItem(claveSesion);
    window.dispatchEvent(new Event(eventoSesion));
  }
  const sobre: Sobre<T> | null = await respuesta.json().catch(() => null);
  if (!respuesta.ok || !sobre?.ok) {
    const mensaje = respuesta.status >= 500
      ? 'El servicio no pudo completar la operación. Intenta de nuevo.'
      : sobre && !sobre.ok ? sobre.error.mensaje : 'El servicio devolvió una respuesta inesperada.';
    throw new ErrorApi(mensaje, respuesta.status);
  }
  return sobre.datos;
}

export const api = {
  catalogo: (filtros: Filtros, signal?: AbortSignal) => pedir<Articulo[]>(ruta('/articulos', filtros), undefined, signal),
  articulo: (id: string, signal?: AbortSignal) => pedir<Articulo>('/articulos/' + encodeURIComponent(id), undefined, signal),
  disponibilidad: (id: string, periodo: Periodo, signal?: AbortSignal) =>
    pedir<Disponibilidad>(ruta('/articulos/' + encodeURIComponent(id) + '/disponibilidad', { ...periodo }), undefined, signal),
  cotizar: (datos: Solicitud, signal?: AbortSignal) => pedir<Cotizacion>('/cotizaciones', datos, signal),
  entrar: (datos: Credenciales) => pedir<Sesion>('/sesiones', datos, undefined, true),
  registrar: (datos: Registro) => pedir<Usuario>('/usuarios', datos, undefined, true),
  confirmar: (datos: Solicitud & { direccionEntrega: string }) => pedir<Reserva>('/reservas', datos),
  reservas: (signal?: AbortSignal) => pedir<Reserva[]>('/reservas', undefined, signal),
  reserva: (id: string, signal?: AbortSignal) =>
    pedir<{ reserva: Reserva; cliente: Usuario }>('/reservas/' + encodeURIComponent(id), undefined, signal),
  cancelar: (id: string, motivo: string) => pedir<Reserva>('/reservas/' + encodeURIComponent(id) + '/solicitudes-cancelacion', { motivo }),
};
