import { Component, inject, OnInit, signal, ViewChild } from "@angular/core";
import { RouterLink, ActivatedRoute } from "@angular/router";
import { FormsModule } from "@angular/forms";
import { Api, FalloApi, Cambios } from "./api";
import {
  Articulo,
  AjusteExistencia,
  Bloqueo,
  Disponibilidad,
  hoy,
  rango,
  mensaje,
} from "./modelos";
import {
  Consulta,
  Estado,
  Paginador,
  Formulario,
  Campo,
  Valores,
  numero,
  texto,
} from "./ui";
@Component({
  imports: [RouterLink, FormsModule, Estado, Paginador],
  template: `<p class="ceja">Disponibilidad y trazabilidad</p>
    <h1>Inventario</h1>
    <div class="filtros">
      <label
        >Buscar artículo<input
          [(ngModel)]="buscar"
          (ngModelChange)="pagina = 1"
          type="search" /></label
      ><button (click)="cargar()">Actualizar</button>
    </div>
    <estado
      [cargando]="c.cargando()"
      [error]="c.error()"
      [vacio]="filtrados.length === 0"
      (reintentar)="cargar()"
      ><div class="tabla">
        <table>
          <thead>
            <tr>
              <th>Artículo</th>
              <th>Categoría</th>
              <th>Total de piezas</th>
              <th>Estado</th>
              <th>Gestión</th>
            </tr>
          </thead>
          <tbody>
            @for (
              a of filtrados.slice((pagina - 1) * 10, pagina * 10);
              track a.id
            ) {
              <tr>
                <td>
                  <a [routerLink]="['/inventario', a.id]">{{ a.nombre }}</a>
                </td>
                <td>{{ a.categoria }}</td>
                <td>{{ a.totalPiezas }}</td>
                <td>{{ a.activo ? "Activo" : "Inactivo" }}</td>
                <td>
                  <a [routerLink]="['/inventario', a.id]"
                    >Existencias y mantenimiento</a
                  >
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <paginador
        [total]="filtrados.length"
        [pagina]="pagina"
        (cambiar)="pagina = $event"
    /></estado>`,
})
export class Inventario implements OnInit {
  private api = inject(Api);
  c = new Consulta<Articulo[]>();
  buscar = "";
  pagina = 1;
  get filtrados() {
    return (this.c.datos() ?? []).filter((a) =>
      a.nombre
        .toLocaleLowerCase("es")
        .includes(this.buscar.toLocaleLowerCase("es")),
    );
  }
  ngOnInit() {
    void this.cargar();
  }
  cargar() {
    return this.c.cargar(() => this.api.pedir<Articulo[]>("/inventario"));
  }
}
const camposAjuste: Campo[] = [
  numero("nueva", "Nueva cantidad total"),
  { ...texto("motivo", "Motivo del ajuste", 500), tipo: "textarea" },
];
const camposBloqueo: Campo[] = [
  numero("cantidad", "Piezas fuera de servicio", 1),
  { nombre: "desde", etiqueta: "Primer día de mantenimiento", tipo: "date" },
  { nombre: "hasta", etiqueta: "Último día de mantenimiento", tipo: "date" },
  { ...texto("motivo", "Motivo del mantenimiento", 500), tipo: "textarea" },
];
@Component({
  imports: [RouterLink, Estado, Formulario, FormsModule],
  template: `<a routerLink="/inventario">← Inventario</a>
    <h1>Existencias y mantenimiento</h1>
    <estado
      [cargando]="c.cargando()"
      [error]="c.error()"
      [noEncontrado]="c.noEncontrado()"
      (reintentar)="cargar()"
    >
      @if (c.datos(); as d) {
        <section class="panel">
          <h2>{{ d.articulo.nombre }}</h2>
          <p>
            <strong>{{ d.articulo.totalPiezas }} piezas totales</strong> ·
            {{ d.articulo.activo ? "Artículo activo" : "Artículo inactivo" }}
          </p>
          <a [routerLink]="['/catalogo', d.articulo.id]"
            >Ver ficha del catálogo</a
          >
        </section>
        <section class="panel">
          <h2>Consultar disponibilidad</h2>
          <form class="filtros" (ngSubmit)="disponibilidad()">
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
            ><button [disabled]="consultando()">Consultar</button>
          </form>
          @if (errorDisponible()) {
            <p role="alert" class="error">{{ errorDisponible() }}</p>
          }
          @if (libres(); as l) {
            <p role="status">
              <strong>{{ l.disponibles }} disponibles</strong> ·
              {{ l.maximoOcupadas }} ocupadas en el pico del periodo ·
              {{ l.deficit }} en déficit.
            </p>
          }
        </section>
        <div class="acciones">
          <button (click)="elegir('ajuste')">Ajustar existencias</button
          ><button class="secundario" (click)="elegir('bloqueo')">
            Bloquear por mantenimiento
          </button>
        </div>
        @if (aviso()) {
          <p class="aviso" role="status">{{ aviso() }}</p>
        }
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <section class="panel">
          <h2>
            {{
              operacion() === "ajuste"
                ? "Ajustar existencias"
                : "Bloquear piezas por mantenimiento"
            }}
          </h2>
          <p>
            {{
              operacion() === "ajuste"
                ? "Indica el nuevo total y explica la compra, pérdida o baja. El servicio protege las piezas comprometidas."
                : "Las piezas se retiran de disponibilidad durante las fechas indicadas, ambas inclusive."
            }}
          </p>
          <formulario
            [campos]="campos()"
            [valores]="valores()"
            [reglas]="reglas"
            [ocupado]="ocupado()"
            [boton]="
              operacion() === 'ajuste'
                ? 'Registrar ajuste'
                : 'Registrar bloqueo'
            "
            (guardar)="guardar($event)"
          />
        </section>
        <section class="panel">
          <h2>Historial de ajustes</h2>
          <table>
            <thead>
              <tr>
                <th>Fecha y hora</th>
                <th>Anterior</th>
                <th>Nuevo</th>
                <th>Motivo</th>
              </tr>
            </thead>
            <tbody>
              @for (a of d.ajustes; track a.id) {
                <tr>
                  <td>{{ a.registradoEn }}</td>
                  <td>{{ a.anterior }}</td>
                  <td>{{ a.nueva }}</td>
                  <td>{{ a.motivo }}</td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="4">Todavía no hay ajustes.</td>
                </tr>
              }
            </tbody>
          </table>
          <h2>Bloqueos de este artículo</h2>
          @for (b of d.bloqueos; track b.id) {
            <p>
              <a [routerLink]="['/mantenimiento', b.id]"
                >{{ b.cantidad }} piezas · {{ b.tipo }} ·
                {{ b.periodo.desde }} a
                {{
                  b.periodo.hasta === "9999-12-31"
                    ? "sin fecha de cierre"
                    : b.periodo.hasta
                }}</a
              >
            </p>
          } @empty {
            <p>No hay bloqueos.</p>
          }
        </section>
      }
    </estado>`,
})
export class InventarioDetalle implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  private cambios = inject(Cambios);
  @ViewChild(Formulario) form?: Formulario;
  c = new Consulta<{
    articulo: Articulo;
    ajustes: AjusteExistencia[];
    bloqueos: Bloqueo[];
  }>();
  operacion = signal("ajuste");
  campos = signal(camposAjuste);
  valores = signal<Valores>({});
  ocupado = signal(false);
  error = signal("");
  aviso = signal("");
  desde = hoy();
  hasta = hoy();
  libres = signal<Disponibilidad | null>(null);
  consultando = signal(false);
  errorDisponible = signal("");
  id = this.route.snapshot.paramMap.get("id")!;
  reglas = (v: Valores) => {
    const e: Valores = {};
    if (this.operacion() === "bloqueo") {
      if (!rango(v["desde"], v["hasta"]))
        e["hasta"] = "La fecha final debe ser igual o posterior a la inicial.";
      if (v["desde"] < hoy())
        e["desde"] = "El mantenimiento no puede comenzar en el pasado.";
    }
    return e;
  };
  ngOnInit() {
    void this.cargar();
  }
  async cargar() {
    await this.c.cargar(async () => {
      const [a, j, b] = await Promise.all([
        this.api.pedir<Articulo[]>("/inventario"),
        this.api.pedir<AjusteExistencia[]>("/ajustes"),
        this.api.pedir<Bloqueo[]>("/bloqueos"),
      ]);
      const articulo = a.find((a) => a.id === this.id);
      if (!articulo)
        throw new FalloApi("El artículo solicitado no existe.", 404);
      return {
        articulo,
        ajustes: j.filter((x) => x.articuloId === this.id).reverse(),
        bloqueos: b.filter((x) => x.articuloId === this.id),
      };
    });
    if (this.c.datos() && !this.c.error())
      this.valores.set(
        this.operacion() === "ajuste"
          ? { nueva: String(this.c.datos()!.articulo.totalPiezas) }
          : { desde: hoy(), hasta: hoy() },
      );
  }
  elegir(tipo: string) {
    if (
      this.cambios.pendientes() &&
      !confirm("Hay cambios sin guardar. ¿Descartarlos?")
    )
      return;
    this.operacion.set(tipo);
    this.campos.set(tipo === "ajuste" ? camposAjuste : camposBloqueo);
    this.valores.set(
      tipo === "ajuste"
        ? { nueva: String(this.c.datos()!.articulo.totalPiezas) }
        : { desde: hoy(), hasta: hoy() },
    );
    this.error.set("");
    this.aviso.set("");
  }
  async guardar(v: Valores) {
    if (
      !confirm(
        this.operacion() === "ajuste"
          ? "¿Registrar el nuevo total de existencias con este motivo?"
          : "¿Retirar estas piezas de disponibilidad durante el mantenimiento?",
      )
    )
      return;
    this.ocupado.set(true);
    this.error.set("");
    this.aviso.set("");
    try {
      if (this.operacion() === "ajuste")
        await this.api.pedir(
          "/articulos/" + encodeURIComponent(this.id) + "/ajustes",
          "POST",
          { nueva: Number(v["nueva"]), motivo: v["motivo"].trim() },
        );
      else
        await this.api.pedir("/bloqueos", "POST", {
          articuloId: this.id,
          cantidad: Number(v["cantidad"]),
          periodo: { desde: v["desde"], hasta: v["hasta"] },
          motivo: v["motivo"].trim(),
        });
      this.form?.limpiar();
      this.libres.set(null);
      await this.cargar();
      this.aviso.set(
        "Operación registrada. Las existencias y el historial ya están actualizados.",
      );
    } catch (e) {
      this.error.set(mensaje(e));
    } finally {
      this.ocupado.set(false);
    }
  }
  async disponibilidad() {
    this.errorDisponible.set("");
    this.libres.set(null);
    if (!rango(this.desde, this.hasta)) {
      this.errorDisponible.set("Elige un rango de fechas válido.");
      return;
    }
    this.consultando.set(true);
    try {
      this.libres.set(
        await this.api.pedir<Disponibilidad>(
          "/articulos/" +
            encodeURIComponent(this.id) +
            "/disponibilidad?" +
            new URLSearchParams({ desde: this.desde, hasta: this.hasta }),
        ),
      );
    } catch (e) {
      this.errorDisponible.set(mensaje(e));
    } finally {
      this.consultando.set(false);
    }
  }
}
@Component({
  imports: [RouterLink, FormsModule, Estado, Paginador],
  template: `<p class="ceja">Mantenimiento, daños y faltantes</p>
    <h1>Piezas fuera de servicio</h1>
    <p>
      Para registrar un mantenimiento, abre el artículo desde
      <a routerLink="/inventario">Inventario</a>.
    </p>
    <div class="filtros">
      <label
        >Artículo<select [(ngModel)]="articulo" (ngModelChange)="pagina = 1">
          <option value="">Todos</option>
          @for (a of articulos; track a.id) {
            <option [value]="a.id">{{ a.nombre }}</option>
          }
        </select></label
      ><label
        >Vigencia<select [(ngModel)]="vigencia" (ngModelChange)="pagina = 1">
          <option value="">Todos</option>
          <option value="vigente">Vigentes y próximos</option>
          <option value="cerrado">Terminados</option>
        </select></label
      ><button (click)="cargar()">Actualizar</button>
    </div>
    <estado
      [cargando]="c.cargando()"
      [error]="c.error()"
      [vacio]="filtrados.length === 0"
      (reintentar)="cargar()"
      ><div class="tabla">
        <table>
          <thead>
            <tr>
              <th>Artículo</th>
              <th>Piezas</th>
              <th>Tipo</th>
              <th>Desde</th>
              <th>Hasta</th>
              <th>Motivo</th>
            </tr>
          </thead>
          <tbody>
            @for (
              b of filtrados.slice((pagina - 1) * 10, pagina * 10);
              track b.id
            ) {
              <tr>
                <td>
                  <a [routerLink]="['/mantenimiento', b.id]">{{
                    nombre(b.articuloId)
                  }}</a>
                </td>
                <td>{{ b.cantidad }}</td>
                <td>{{ b.tipo }}</td>
                <td>{{ b.periodo.desde }}</td>
                <td>
                  {{
                    b.periodo.hasta === "9999-12-31"
                      ? "Sin cierre"
                      : b.periodo.hasta
                  }}
                </td>
                <td>{{ b.motivo }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <paginador
        [total]="filtrados.length"
        [pagina]="pagina"
        (cambiar)="pagina = $event"
    /></estado>`,
})
export class Mantenimientos implements OnInit {
  private api = inject(Api);
  c = new Consulta<Bloqueo[]>();
  articulos: Articulo[] = [];
  articulo = "";
  vigencia = "vigente";
  pagina = 1;
  get filtrados() {
    return (this.c.datos() ?? []).filter(
      (b) =>
        (!this.articulo || b.articuloId === this.articulo) &&
        (!this.vigencia ||
          (this.vigencia === "vigente"
            ? b.periodo.hasta >= hoy()
            : b.periodo.hasta < hoy())),
    );
  }
  nombre(id: string) {
    return this.articulos.find((a) => a.id === id)?.nombre ?? id;
  }
  ngOnInit() {
    void this.cargar();
  }
  cargar() {
    return this.c.cargar(async () => {
      const [b, a] = await Promise.all([
        this.api.pedir<Bloqueo[]>("/bloqueos"),
        this.api.pedir<Articulo[]>("/inventario"),
      ]);
      this.articulos = a;
      return b;
    });
  }
}
@Component({
  imports: [RouterLink, Estado, Formulario],
  template: `<a routerLink="/mantenimiento">← Fuera de servicio</a>
    <h1>Detalle del bloqueo</h1>
    <estado
      [cargando]="c.cargando()"
      [error]="c.error()"
      [noEncontrado]="c.noEncontrado()"
      (reintentar)="cargar()"
    >
      @if (c.datos(); as b) {
        <section class="panel">
          <h2>{{ nombre }}</h2>
          <p>{{ b.cantidad }} piezas · {{ b.tipo }}</p>
          <p>{{ b.motivo }}</p>
          <p>
            Desde {{ b.periodo.desde }} hasta
            {{
              b.periodo.hasta === "9999-12-31"
                ? "resolución del incidente"
                : b.periodo.hasta
            }}.
          </p>
          @if (b.reservaId) {
            <a [routerLink]="['/reservas', b.reservaId]"
              >Ver reserva del incidente</a
            >
          }
        </section>
        @if (aviso()) {
          <p role="status" class="aviso">{{ aviso() }}</p>
        }
        @if (error()) {
          <p role="alert" class="error">{{ error() }}</p>
        }
        <section class="panel">
          <h2>Registrar resolución</h2>
          <p>
            Indica el último día fuera de servicio. Las piezas vuelven a estar
            disponibles al día siguiente. El servicio valida las fechas y
            conserva el historial.
          </p>
          <formulario
            [campos]="campos"
            [valores]="valores"
            [ocupado]="ocupado()"
            boton="Registrar último día fuera de servicio"
            (guardar)="guardar($event)"
          />
        </section>
      }
    </estado>`,
})
export class BloqueoDetalle implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  @ViewChild(Formulario) form?: Formulario;
  c = new Consulta<Bloqueo>();
  nombre = "";
  campos: Campo[] = [
    {
      nombre: "ultimoDia",
      etiqueta: "Último día fuera de servicio",
      tipo: "date",
    },
  ];
  valores = { ultimoDia: hoy() };
  error = signal("");
  aviso = signal("");
  ocupado = signal(false);
  id = this.route.snapshot.paramMap.get("id")!;
  ngOnInit() {
    void this.cargar();
  }
  cargar() {
    return this.c.cargar(async () => {
      const [b, a] = await Promise.all([
        this.api.pedir<Bloqueo[]>("/bloqueos"),
        this.api.pedir<Articulo[]>("/inventario"),
      ]);
      const dato = b.find((x) => x.id === this.id);
      if (!dato) throw new FalloApi("El bloqueo solicitado no existe.", 404);
      this.nombre =
        a.find((a) => a.id === dato.articuloId)?.nombre ?? dato.articuloId;
      return dato;
    });
  }
  async guardar(v: Valores) {
    if (!confirm("¿Registrar esta fecha de resolución del bloqueo?")) return;
    this.ocupado.set(true);
    this.error.set("");
    try {
      await this.api.pedir(
        "/bloqueos/" + encodeURIComponent(this.id),
        "PATCH",
        { ultimoDiaFueraServicio: v["ultimoDia"] },
      );
      this.form?.limpiar();
      await this.cargar();
      this.aviso.set(
        "Resolución registrada. La disponibilidad considera la nueva fecha.",
      );
    } catch (e) {
      this.error.set(mensaje(e));
    } finally {
      this.ocupado.set(false);
    }
  }
}
