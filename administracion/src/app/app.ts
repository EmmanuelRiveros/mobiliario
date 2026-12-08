import { Component, inject, HostListener } from "@angular/core";
import {
  Router,
  RouterOutlet,
  RouterLink,
  RouterLinkActive,
  NavigationEnd,
} from "@angular/router";
import { Sesion, Cambios } from "./api";
@Component({
  selector: "app-root",
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `<a class="salto" href="#contenido">Saltar al contenido</a>
    <header>
      <a class="marca" routerLink="/resumen"
        ><span>MA</span> Mesa Abierta <small>Administración</small></a
      >
      @if (s.activa()) {
        <div class="cuenta">
          <span>{{ s.usuario()?.nombre }} · Administrador</span
          ><button class="secundario" (click)="s.salir()">Cerrar sesión</button>
        </div>
      }
    </header>
    <div [class.layout]="s.activa()">
      @if (s.activa()) {
        <aside>
          <nav aria-label="Administración">
            @for (n of navegacion; track n.ruta) {
              <a [routerLink]="n.ruta" routerLinkActive="actual">{{
                n.texto
              }}</a>
            }
          </nav>
          <p class="ayuda">Panel del personal</p>
        </aside>
      }
      <main
        id="contenido"
        [hidden]="!s.activa() && !router.url.startsWith('/entrar')"
      >
        <router-outlet />
      </main>
    </div>
    <footer>Mesa Abierta · Renta de mobiliario para eventos</footer>`,
})
export class App {
  readonly s = inject(Sesion);
  readonly router = inject(Router);
  private cambios = inject(Cambios);
  navegacion = [
    { ruta: "/resumen", texto: "Resumen" },
    { ruta: "/catalogo", texto: "Artículos" },
    { ruta: "/inventario", texto: "Inventario" },
    { ruta: "/mantenimiento", texto: "Fuera de servicio" },
    { ruta: "/reservas", texto: "Reservas" },
    { ruta: "/calendario", texto: "Calendario" },
  ];
  constructor() {
    this.router.events.subscribe((e) => {
      if (e instanceof NavigationEnd)
        queueMicrotask(() => {
          const h = document.querySelector<HTMLElement>("h1");
          if (h) {
            h.tabIndex = -1;
            h.focus({ preventScroll: true });
          }
        });
    });
  }
  @HostListener("window:beforeunload", ["$event"]) antesSalir(
    e: BeforeUnloadEvent,
  ) {
    if (this.s.activa() && this.cambios.pendientes()) {
      e.preventDefault();
      e.returnValue = "";
    }
  }
}
@Component({
  imports: [RouterLink],
  template: `<h1>Página no encontrada</h1>
    <p>Esta dirección no corresponde a una pantalla del panel.</p>
    <a routerLink="/resumen">Volver al resumen</a>`,
})
export class NoEncontrado {}
