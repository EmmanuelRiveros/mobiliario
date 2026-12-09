/** Transporte del portal del avance 3, extraído para reutilizarlo en móvil. */
export type SesionHttp = { token: string };
export class ErrorApi extends Error {
  constructor(
    message: string,
    public readonly estado: number,
  ) {
    super(message);
  }
}
export function crearClienteHttp(config: {
  base: () => string;
  sesion: () => string | null;
  expirar: () => void;
}) {
  return async function pedir<T>(
    path: string,
    body?: unknown,
    signal?: AbortSignal,
    acceso = false,
  ): Promise<T> {
    const base = config.base().trim().replace(/\/+$/, "");
    if (!base)
      throw new ErrorApi(
        "Configura la dirección del servicio para continuar.",
        0,
      );
    const guardada = config.sesion();
    let token: string | undefined;
    try {
      token = guardada ? (JSON.parse(guardada) as SesionHttp).token : undefined;
    } catch {}
    const headers = new Headers();
    if (body !== undefined) headers.set("Content-Type", "application/json");
    if (token && !acceso) headers.set("Authorization", "Bearer " + token);
    let respuesta: Response;
    try {
      const limite = AbortSignal.timeout(10000);
      respuesta = await fetch(base + path, {
        method: body === undefined ? "GET" : "POST",
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: signal ? AbortSignal.any([signal, limite]) : limite,
      });
    } catch (error) {
      if (signal?.aborted) throw error;
      throw new ErrorApi(
        "No pudimos conectar con el servicio. Revisa la conexión e intenta de nuevo.",
        0,
      );
    }
    if (
      respuesta.status === 401 &&
      token &&
      !acceso &&
      config.sesion() === guardada
    )
      config.expirar();
    const sobre = await respuesta.json().catch(() => null);
    if (!respuesta.ok || !sobre?.ok)
      throw new ErrorApi(
        respuesta.status >= 500
          ? "El servicio no pudo completar la operación. Intenta de nuevo."
          : (sobre?.error?.mensaje ??
              "El servicio devolvió una respuesta inesperada."),
        respuesta.status,
      );
    return sobre.datos as T;
  };
}
