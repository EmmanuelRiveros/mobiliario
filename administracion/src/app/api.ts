import { inject, Injectable, InjectionToken, signal } from "@angular/core";
import {
  HttpClient,
  HttpErrorResponse,
  HttpInterceptorFn,
} from "@angular/common/http";
import { Router, CanActivateFn, CanDeactivateFn } from "@angular/router";
import { firstValueFrom, catchError, throwError, timeout } from "rxjs";
import type { Usuario } from "./modelos";
export const API_URL = new InjectionToken<string>("API_URL");
const CLAVE = "mesa-abierta.administracion";
export class FalloApi extends Error {
  constructor(
    m: string,
    public estado = 0,
    public codigo = "",
  ) {
    super(m);
  }
}
@Injectable({ providedIn: "root" })
export class Sesion {
  private http = inject(HttpClient);
  private base = inject(API_URL);
  private router = inject(Router);
  private timer?: ReturnType<typeof setTimeout>;
  readonly usuario = signal<Usuario | null>(null);
  readonly token = signal("");
  readonly aviso = signal("");
  private vence = 0;
  constructor() {
    try {
      const d = JSON.parse(sessionStorage.getItem(CLAVE) ?? "null");
      if (
        d?.usuario?.rol === "administrador" &&
        typeof d.token === "string" &&
        d.vence > Date.now()
      ) {
        this.usuario.set(d.usuario);
        this.token.set(d.token);
        this.vence = d.vence;
        this.programar();
      } else sessionStorage.removeItem(CLAVE);
    } catch {
      sessionStorage.removeItem(CLAVE);
    }
  }
  activa() {
    return (
      this.usuario()?.rol === "administrador" &&
      this.vence > Date.now() &&
      !!this.token()
    );
  }
  private programar() {
    clearTimeout(this.timer);
    this.timer = setTimeout(
      () => this.salir("Tu sesión expiró. Inicia sesión de nuevo."),
      Math.max(0, this.vence - Date.now()),
    );
  }
  async entrar(correo: string, password: string) {
    const r = await firstValueFrom(
      this.http
        .post<{
          datos: { usuario: Usuario; token: string; expiraEnSegundos: number };
        }>(this.base + "/sesiones", { correo, password })
        .pipe(timeout(10000)),
    );
    const d = r.datos;
    if (d.usuario.rol !== "administrador")
      throw new FalloApi(
        "Esta cuenta es de cliente. Solo administración puede entrar al panel.",
        403,
      );
    this.vence = Date.now() + d.expiraEnSegundos * 1000;
    this.usuario.set(d.usuario);
    this.token.set(d.token);
    this.aviso.set("");
    sessionStorage.setItem(CLAVE, JSON.stringify({ ...d, vence: this.vence }));
    this.programar();
  }
  async verificar() {
    if (!this.activa()) return false;
    try {
      const r = await firstValueFrom(
        this.http
          .get<{ datos: Usuario }>(this.base + "/usuarios/me")
          .pipe(timeout(10000)),
      );
      if (r.datos.rol !== "administrador") {
        this.salir("Tu cuenta no tiene acceso administrativo.");
        return false;
      }
      this.usuario.set(r.datos);
      return true;
    } catch (e) {
      this.salir(
        e instanceof HttpErrorResponse && e.status === 0
          ? "No se pudo verificar la sesión. Revisa el servicio e intenta entrar de nuevo."
          : "La sesión ya no es válida. Inicia sesión de nuevo.",
      );
      return false;
    }
  }
  salir(aviso = "Sesión cerrada.") {
    clearTimeout(this.timer);
    sessionStorage.removeItem(CLAVE);
    this.token.set("");
    this.usuario.set(null);
    this.vence = 0;
    this.aviso.set(aviso);
    void this.router.navigateByUrl("/entrar");
  }
}
export const credencial: HttpInterceptorFn = (req, next) => {
  const base = inject(API_URL),
    s = inject(Sesion);
  const propia = req.url.startsWith(base + "/");
  const token = s.token();
  const acceso = req.url === base + "/sesiones";
  return next(
    propia && token && !acceso
      ? req.clone({ setHeaders: { Authorization: "Bearer " + token } })
      : req,
  ).pipe(
    catchError((e) => {
      if (propia && !acceso && e.status === 401 && token && s.token() === token)
        s.salir(
          "La credencial expiró o dejó de ser válida. Inicia sesión de nuevo.",
        );
      return throwError(() => e);
    }),
  );
};
export const autorizada: CanActivateFn = async (_, state) => {
  const s = inject(Sesion),
    router = inject(Router);
  return (
    (await s.verificar()) ||
    router.createUrlTree(["/entrar"], { queryParams: { volver: state.url } })
  );
};
@Injectable({ providedIn: "root" })
export class Cambios {
  readonly pendientes = signal(false);
}
export const salirFormulario: CanDeactivateFn<unknown> = () => {
  const s = inject(Sesion),
    c = inject(Cambios);
  return (
    !s.activa() ||
    !c.pendientes() ||
    confirm("Hay cambios sin guardar. ¿Salir y descartarlos?")
  );
};
@Injectable({ providedIn: "root" })
export class Api {
  private http = inject(HttpClient);
  readonly base = inject(API_URL);
  async pedir<T>(ruta: string, method = "GET", body?: unknown): Promise<T> {
    try {
      const r = await firstValueFrom(
        this.http
          .request<{
            ok: boolean;
            datos: T;
            error?: { codigo: string; mensaje: string };
          }>(method, this.base + ruta, { body })
          .pipe(timeout(10000)),
      );
      if (!r.ok) throw new FalloApi(r.error?.mensaje ?? "Respuesta no válida.");
      return r.datos;
    } catch (e) {
      if (e instanceof FalloApi) throw e;
      if (e instanceof HttpErrorResponse)
        throw new FalloApi(
          e.status >= 500
            ? "El servicio no pudo completar la operación. Intenta de nuevo."
            : (e.error?.error?.mensaje ??
                "No se pudo conectar con el servicio. Reintenta."),
          e.status,
          e.error?.error?.codigo,
        );
      throw new FalloApi(
        "El servicio tardó demasiado. Revisa la conexión y reintenta.",
      );
    }
  }
}
