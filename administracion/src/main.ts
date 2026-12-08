import { provideBrowserGlobalErrorListeners } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import { provideHttpClient, withInterceptors } from "@angular/common/http";
import { provideRouter } from "@angular/router";
import { App, NoEncontrado } from "./app/app";
import { API_URL, autorizada, salirFormulario, credencial } from "./app/api";
import { Acceso } from "./app/acceso";
import { Tablero, Calendario } from "./app/resumen";
import { Catalogo, ArticuloEditor, ArticuloDetalle } from "./app/catalogo";
import {
  Inventario,
  InventarioDetalle,
  Mantenimientos,
  BloqueoDetalle,
} from "./app/inventario";
import { Reservas, ReservaNueva, ReservaDetalle } from "./app/reservas";
async function iniciar() {
  const response = await fetch("/config.json");
  if (!response.ok) throw new Error("No se encontró config.json.");
  const config = await response.json();
  const url = new URL(config.apiUrl);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw new Error("Revisa apiUrl en config.json.");
  await bootstrapApplication(App, {
    providers: [
      provideBrowserGlobalErrorListeners(),
      { provide: API_URL, useValue: url.href.replace(/\/+$/, "") },
      provideHttpClient(withInterceptors([credencial])),
      provideRouter([
        { path: "entrar", component: Acceso },
        {
          path: "",
          canActivate: [autorizada],
          canActivateChild: [autorizada],
          children: [
            { path: "", pathMatch: "full", redirectTo: "resumen" },
            { path: "resumen", component: Tablero },
            { path: "catalogo", component: Catalogo },
            {
              path: "catalogo/nuevo",
              component: ArticuloEditor,
              canDeactivate: [salirFormulario],
            },
            {
              path: "catalogo/:id/editar",
              component: ArticuloEditor,
              canDeactivate: [salirFormulario],
            },
            { path: "catalogo/:id", component: ArticuloDetalle },
            { path: "inventario", component: Inventario },
            {
              path: "inventario/:id",
              component: InventarioDetalle,
              canDeactivate: [salirFormulario],
            },
            { path: "mantenimiento", component: Mantenimientos },
            {
              path: "mantenimiento/:id",
              component: BloqueoDetalle,
              canDeactivate: [salirFormulario],
            },
            { path: "reservas", component: Reservas },
            {
              path: "reservas/nueva",
              component: ReservaNueva,
              canDeactivate: [salirFormulario],
            },
            {
              path: "reservas/:id",
              component: ReservaDetalle,
              canDeactivate: [salirFormulario],
            },
            { path: "calendario", component: Calendario },
            { path: "**", component: NoEncontrado },
          ],
        },
      ]),
    ],
  });
}
iniciar().catch(() => {
  document.body.textContent =
    "No se pudo iniciar el panel. Revisa public/config.json y vuelve a cargar.";
});
