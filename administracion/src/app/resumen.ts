import { Component, inject, OnInit } from "@angular/core";
import { RouterLink } from "@angular/router";
import { FormsModule } from "@angular/forms";
import { Api } from "./api";
import { Consulta, Estado } from "./ui";
import {
  Resumen,
  Articulo,
  DiaCalendario,
  dinero,
  hoy,
  rango,
} from "./modelos";
@Component({
  imports: [RouterLink, FormsModule, Estado],
  template: `<div class="titulo">
      <div>
        <p class="ceja">Operación del negocio</p>
        <h1>Resumen</h1>
      </div>
      <button (click)="cargar()">Actualizar</button>
    </div>
    <form class="filtros" (ngSubmit)="cargar()">
      <label
        >Desde<input
          type="date"
          name="desde"
          [(ngModel)]="desde"
          required /></label
      ><label
        >Hasta<input
          type="date"
          name="hasta"
          [(ngModel)]="hasta"
          required /></label
      ><button>Consultar periodo</button>
    </form>
    @if (errorPeriodo) {
      <p role="alert" class="error">{{ errorPeriodo }}</p>
    }
    <estado
      [cargando]="c.cargando()"
      [error]="c.error()"
      (reintentar)="cargar()"
    >
      @if (c.datos(); as d) {
        <div class="metricas">
          <article>
            <span>Entregas de hoy</span
            ><strong>{{ d.entregasDelDia.length }}</strong>
          </article>
          <article>
            <span>Recolecciones pendientes</span
            ><strong>{{ d.recoleccionesPendientes.length }}</strong>
          </article>
          <article>
            <span>Rentas cobradas del periodo</span
            ><strong>{{ dinero(d.ingresoRentasCentavos) }}</strong>
          </article>
          <article>
            <span>Piezas fuera de servicio hoy</span
            ><strong>{{ fuera(d) }}</strong>
          </article>
        </div>
        <p class="ayuda">
          Entregas y pendientes se calculan al día de hoy en Hermosillo.
          Ingresos y demanda corresponden al periodo consultado; la garantía no
          se cuenta como ingreso.
        </p>
        <div class="dos-columnas">
          <section class="panel">
            <h2>Entregas de hoy</h2>
            @for (id of d.entregasDelDia; track id) {
              <p>
                <a [routerLink]="['/reservas', id]">Abrir reserva {{ id }}</a>
              </p>
            } @empty {
              <p>No hay entregas programadas para hoy.</p>
            }
            <h2>Recolecciones pendientes</h2>
            @for (id of d.recoleccionesPendientes; track id) {
              <p>
                <a [routerLink]="['/reservas', id]">Abrir reserva {{ id }}</a>
              </p>
            } @empty {
              <p>No hay recolecciones vencidas pendientes.</p>
            }
          </section>
          <section class="panel">
            <h2>Artículos más rentados</h2>
            <table>
              <thead>
                <tr>
                  <th>Artículo</th>
                  <th>Piezas</th>
                </tr>
              </thead>
              <tbody>
                @for (a of d.articulosMasRentados; track a.articuloId) {
                  <tr>
                    <td>
                      <a [routerLink]="['/catalogo', a.articuloId]">{{
                        a.nombre
                      }}</a>
                    </td>
                    <td>{{ a.piezas }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="2">Sin reservas en este periodo.</td>
                  </tr>
                }
              </tbody>
            </table>
          </section>
        </div>
        <section class="panel">
          <h2>Fuera de servicio hoy</h2>
          <table>
            <thead>
              <tr>
                <th>Artículo</th>
                <th>Piezas</th>
                <th>Motivo</th>
              </tr>
            </thead>
            <tbody>
              @for (b of d.piezasFueraServicio; track $index) {
                <tr>
                  <td>
                    <a [routerLink]="['/inventario', b.articuloId]">{{
                      nombre(b.articuloId)
                    }}</a>
                  </td>
                  <td>{{ b.cantidad }}</td>
                  <td>{{ b.motivo === "dano" ? "Daño" : b.motivo }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="3">No hay piezas fuera de servicio.</td>
                </tr>
              }
            </tbody>
          </table>
        </section>
      }
    </estado>`,
})
export class Tablero implements OnInit {
  private api = inject(Api);
  c = new Consulta<Resumen>();
  articulos: Articulo[] = [];
  desde = hoy().slice(0, 8) + "01";
  hasta = hoy();
  errorPeriodo = "";
  dinero = dinero;
  ngOnInit() {
    void this.cargar();
  }
  nombre(id: string) {
    return this.articulos.find((a) => a.id === id)?.nombre ?? id;
  }
  fuera(d: Resumen) {
    return d.piezasFueraServicio.reduce((s, a) => s + a.cantidad, 0);
  }
  async cargar() {
    this.errorPeriodo = "";
    if (!rango(this.desde, this.hasta)) {
      this.errorPeriodo =
        "Elige un periodo válido; hasta no puede ser anterior a desde.";
      return;
    }
    await this.c.cargar(async () => {
      const [d, a] = await Promise.all([
        this.api.pedir<Resumen>(
          "/resumen?" +
            new URLSearchParams({ desde: this.desde, hasta: this.hasta }),
        ),
        this.api.pedir<Articulo[]>("/inventario"),
      ]);
      this.articulos = a;
      return d;
    });
  }
}
@Component({
  imports: [RouterLink, FormsModule, Estado],
  template: `<p class="ceja">Plan de carga y retorno</p>
    <h1>Calendario de ocupación</h1>
    <form class="filtros" (ngSubmit)="cargar()">
      <label
        >Desde<input
          type="date"
          name="desde"
          [(ngModel)]="desde"
          required /></label
      ><label
        >Hasta<input
          type="date"
          name="hasta"
          [(ngModel)]="hasta"
          required /></label
      ><button>Consultar calendario</button>
    </form>
    @if (errorPeriodo) {
      <p role="alert" class="error">{{ errorPeriodo }}</p>
    }
    <estado
      [cargando]="c.cargando()"
      [error]="c.error()"
      [vacio]="c.datos()?.length === 0"
      (reintentar)="cargar()"
    >
      @for (d of c.datos() ?? []; track d.fecha) {
        <section class="panel dia">
          <h2>{{ d.fecha }}</h2>
          <div class="dos-columnas">
            <div>
              <h3>Entregas programadas</h3>
              @for (id of d.entregas; track id) {
                <p>
                  <a [routerLink]="['/reservas', id]">{{ id }}</a>
                </p>
              } @empty {
                <p>Sin entregas.</p>
              }
              <h3>Recolecciones programadas</h3>
              @for (id of d.recolecciones; track id) {
                <p>
                  <a [routerLink]="['/reservas', id]">{{ id }}</a>
                </p>
              } @empty {
                <p>Sin recolecciones.</p>
              }
            </div>
            <table>
              <thead>
                <tr>
                  <th>Artículo</th>
                  <th>Libres</th>
                  <th>Déficit</th>
                </tr>
              </thead>
              <tbody>
                @for (a of d.disponibilidad; track a.articuloId) {
                  <tr>
                    <td>
                      <a [routerLink]="['/inventario', a.articuloId]">{{
                        nombre(a.articuloId)
                      }}</a>
                    </td>
                    <td>{{ a.disponibles }}</td>
                    <td [class.error-campo]="a.deficit > 0">{{ a.deficit }}</td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="3">Sin artículos.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    </estado>`,
})
export class Calendario implements OnInit {
  private api = inject(Api);
  c = new Consulta<DiaCalendario[]>();
  articulos: Articulo[] = [];
  desde = hoy();
  hasta = hoy();
  errorPeriodo = "";
  ngOnInit() {
    void this.cargar();
  }
  nombre(id: string) {
    return this.articulos.find((a) => a.id === id)?.nombre ?? id;
  }
  async cargar() {
    const dias =
      (Date.parse(this.hasta) - Date.parse(this.desde)) / 86400000 + 1;
    if (!rango(this.desde, this.hasta) || dias > 366) {
      this.errorPeriodo = "Elige un rango ordenado de hasta 366 días.";
      return;
    }
    this.errorPeriodo = "";
    await this.c.cargar(async () => {
      const [d, a] = await Promise.all([
        this.api.pedir<DiaCalendario[]>(
          "/calendario?" +
            new URLSearchParams({ desde: this.desde, hasta: this.hasta }),
        ),
        this.api.pedir<Articulo[]>("/inventario"),
      ]);
      this.articulos = a;
      return d;
    });
  }
}
