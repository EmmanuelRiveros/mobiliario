import { Component, inject, OnInit, signal, ViewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink, ActivatedRoute, Router } from "@angular/router";
import { Api, FalloApi } from "./api";
import {
  Consulta,
  Estado,
  Paginador,
  Formulario,
  Campo,
  Valores,
  texto,
  numero,
  monto,
} from "./ui";
import { Articulo, dinero, centavos, pesos, mensaje } from "./modelos";
@Component({
  imports: [RouterLink, FormsModule, Estado, Paginador],
  template: `<div class="titulo">
      <div>
        <p class="ceja">Catálogo e inventario</p>
        <h1>Artículos</h1>
      </div>
      <a class="boton" routerLink="/catalogo/nuevo">Registrar artículo</a>
    </div>
    <div class="filtros">
      <label
        >Buscar por nombre<input
          [(ngModel)]="buscar"
          (ngModelChange)="pagina = 1"
          type="search" /></label
      ><label
        >Categoría<select [(ngModel)]="categoria" (ngModelChange)="pagina = 1">
          <option value="">Todas</option>
          @for (c of categorias; track c) {
            <option>{{ c }}</option>
          }
        </select></label
      ><label
        >Estado<select [(ngModel)]="activo" (ngModelChange)="pagina = 1">
          <option value="">Todos</option>
          <option value="1">Activos</option>
          <option value="0">Inactivos</option>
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
              <th>Categoría</th>
              <th>Precio por día</th>
              <th>Existencias</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            @for (a of visibles; track a.id) {
              <tr>
                <td>
                  <a [routerLink]="['/catalogo', a.id]">{{ a.nombre }}</a>
                </td>
                <td>{{ a.categoria }}</td>
                <td>{{ dinero(a.precioDiaCentavos) }}</td>
                <td>{{ a.totalPiezas }}</td>
                <td>
                  <span class="etiqueta">{{
                    a.activo ? "Activo" : "Inactivo"
                  }}</span>
                </td>
                <td class="acciones">
                  <a [routerLink]="['/catalogo', a.id, 'editar']">Editar</a
                  ><a [routerLink]="['/inventario', a.id]">Inventario</a>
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
export class Catalogo implements OnInit {
  private api = inject(Api);
  c = new Consulta<Articulo[]>();
  buscar = "";
  categoria = "";
  activo = "";
  pagina = 1;
  dinero = dinero;
  get categorias() {
    return [...new Set((this.c.datos() ?? []).map((a) => a.categoria))].sort();
  }
  get filtrados() {
    return (this.c.datos() ?? []).filter(
      (a) =>
        a.nombre
          .toLocaleLowerCase("es")
          .includes(this.buscar.toLocaleLowerCase("es")) &&
        (!this.categoria || a.categoria === this.categoria) &&
        (!this.activo || a.activo === (this.activo === "1")),
    );
  }
  get visibles() {
    return this.filtrados.slice((this.pagina - 1) * 10, this.pagina * 10);
  }
  ngOnInit() {
    void this.cargar();
  }
  async cargar() {
    await this.c.cargar(() => this.api.pedir<Articulo[]>("/inventario"));
    this.pagina = 1;
  }
}
export const camposArticulo = (nuevo: boolean): Campo[] => [
  texto("nombre", "Nombre del artículo"),
  { ...texto("descripcion", "Descripción", 1000), tipo: "textarea" },
  texto("categoria", "Categoría", 80),
  {
    ...texto("fotografias", "Fotografías", 10009),
    tipo: "textarea",
    ayuda:
      "Una URL http/https por línea (entre 1 y 10), o docs/imagenes/silla.svg y docs/imagenes/mesa.svg para las ilustraciones de ejemplo.",
  },
  monto("precio", "Precio por día", 0.01),
  monto("dano", "Cargo por pieza dañada"),
  monto("reposicion", "Valor de reposición por pieza", 0.01),
  ...(nuevo ? [numero("total", "Cantidad total de piezas")] : []),
  {
    nombre: "activo",
    etiqueta: "Estado del catálogo",
    tipo: "select",
    opciones: [
      { valor: "1", texto: "Activo" },
      { valor: "0", texto: "Inactivo" },
    ],
  },
];
const fotos = (v: string) =>
  v
    .split(/\r?\n/)
    .map((x) => x.trim())
    .filter(Boolean);
const datosArticulo = (v: Valores) => ({
  nombre: v["nombre"].trim(),
  descripcion: v["descripcion"].trim(),
  categoria: v["categoria"].trim(),
  fotografias: fotos(v["fotografias"]),
  precioDiaCentavos: centavos(v["precio"]),
  cargoDanoCentavos: centavos(v["dano"]),
  valorReposicionCentavos: centavos(v["reposicion"]),
  activo: v["activo"] === "1",
});
@Component({
  imports: [RouterLink, Formulario, Estado],
  template: `<a routerLink="/catalogo">← Artículos</a>
    <h1>{{ nuevo ? "Registrar artículo" : "Editar artículo" }}</h1>
    <p>
      Importes en pesos MXN. Las existencias de un artículo existente se
      modifican desde Inventario, indicando el motivo.
    </p>
    <estado
      [cargando]="c.cargando()"
      [error]="c.error()"
      [noEncontrado]="c.noEncontrado()"
      (reintentar)="cargar()"
    >
      @if (error()) {
        <p role="alert" class="error">{{ error() }}</p>
      }
      <formulario
        [campos]="campos"
        [valores]="valores()"
        [reglas]="reglas"
        [ocupado]="ocupado()"
        (guardar)="guardar($event)"
    /></estado>`,
})
export class ArticuloEditor implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  @ViewChild(Formulario) form?: Formulario;
  c = new Consulta<Articulo | null>();
  id = this.route.snapshot.paramMap.get("id");
  nuevo = !this.id;
  campos = camposArticulo(this.nuevo);
  valores = signal<Valores>({ activo: "1" });
  error = signal("");
  ocupado = signal(false);
  reglas = (v: Valores) => {
    const e: Valores = {};
    if (Number(v["dano"]) > Number(v["reposicion"]))
      e["dano"] = "El cargo por daño no puede superar la reposición.";
    const f = fotos(v["fotografias"] ?? "");
    if (
      f.length < 1 ||
      f.length > 10 ||
      f.some(
        (x) =>
          x.length > 1000 ||
          !(
            /^https?:\/\//i.test(x) ||
            /^docs\/imagenes\/(silla|mesa)\.svg$/.test(x)
          ),
      )
    )
      e["fotografias"] =
        "Indica entre 1 y 10 referencias válidas, una por línea.";
    return e;
  };
  ngOnInit() {
    void this.cargar();
  }
  async cargar() {
    if (this.nuevo) return;
    await this.c.cargar(async () => {
      const a = (await this.api.pedir<Articulo[]>("/inventario")).find(
        (a) => a.id === this.id,
      );
      if (!a) throw new FalloApi("El artículo solicitado no existe.", 404);
      return a;
    });
    const a = this.c.datos();
    if (a && !this.c.error())
      this.valores.set({
        nombre: a.nombre,
        descripcion: a.descripcion,
        categoria: a.categoria,
        fotografias: a.fotografias.join("\n"),
        precio: pesos(a.precioDiaCentavos),
        dano: pesos(a.cargoDanoCentavos),
        reposicion: pesos(a.valorReposicionCentavos),
        activo: a.activo ? "1" : "0",
      });
  }
  async guardar(v: Valores) {
    this.error.set("");
    this.ocupado.set(true);
    try {
      const a = await this.api.pedir<Articulo>(
        this.nuevo
          ? "/articulos"
          : "/articulos/" + encodeURIComponent(this.id!),
        this.nuevo ? "POST" : "PUT",
        {
          ...datosArticulo(v),
          ...(this.nuevo ? { totalPiezas: Number(v["total"]) } : {}),
        },
      );
      this.form?.limpiar();
      await this.router.navigate(["/catalogo", a.id], {
        queryParams: { guardado: "1" },
      });
    } catch (e) {
      this.error.set(mensaje(e));
    } finally {
      this.ocupado.set(false);
    }
  }
}
@Component({
  imports: [RouterLink, Estado],
  template: `<a routerLink="/catalogo">← Artículos</a>
    <h1>Detalle del artículo</h1>
    <estado
      [cargando]="c.cargando()"
      [error]="c.error()"
      [noEncontrado]="c.noEncontrado()"
      (reintentar)="cargar()"
    >
      @if (c.datos(); as a) {
        @if (guardado) {
          <p class="aviso" role="status">
            El artículo se guardó correctamente. El portal refleja los datos
            nuevos en su siguiente consulta.
          </p>
        }
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        <section class="panel">
          <div class="titulo">
            <h2>{{ a.nombre }}</h2>
            <span class="etiqueta">{{ a.activo ? "Activo" : "Inactivo" }}</span>
          </div>
          <p>{{ a.descripcion }}</p>
          <dl>
            <div>
              <dt>Categoría</dt>
              <dd>{{ a.categoria }}</dd>
            </div>
            <div>
              <dt>Precio por día</dt>
              <dd>{{ dinero(a.precioDiaCentavos) }}</dd>
            </div>
            <div>
              <dt>Piezas totales</dt>
              <dd>{{ a.totalPiezas }}</dd>
            </div>
            <div>
              <dt>Cargo por daño / reposición</dt>
              <dd>
                {{ dinero(a.cargoDanoCentavos) }} /
                {{ dinero(a.valorReposicionCentavos) }}
              </dd>
            </div>
          </dl>
          <div class="fotos">
            @for (f of a.fotografias; track $index) {
              <img
                [src]="imagen(f)"
                [alt]="a.nombre"
                (error)="$any($event.target).hidden = true"
              />
            }
          </div>
          <div class="acciones">
            <a class="boton" [routerLink]="['/catalogo', a.id, 'editar']"
              >Editar datos</a
            ><a [routerLink]="['/inventario', a.id]"
              >Ajustar existencias o bloquear piezas</a
            ><button
              class="secundario"
              [disabled]="ocupado()"
              (click)="estado(a)"
            >
              {{ a.activo ? "Desactivar artículo" : "Reactivar artículo" }}
            </button>
          </div>
          <p class="ayuda">
            La desactivación retira el artículo del catálogo público y de nuevas
            rentas. Conserva las reservas y su historial.
          </p>
        </section>
      }
    </estado>`,
})
export class ArticuloDetalle implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  c = new Consulta<Articulo>();
  error = signal("");
  ocupado = signal(false);
  guardado = this.route.snapshot.queryParamMap.has("guardado");
  dinero = dinero;
  ngOnInit() {
    void this.cargar();
  }
  imagen(f: string) {
    return /^https?:\/\//i.test(f)
      ? f
      : /^docs\/imagenes\/(silla|mesa)\.svg$/.test(f)
        ? "/" + f
        : "";
  }
  async cargar() {
    await this.c.cargar(async () => {
      const a = (await this.api.pedir<Articulo[]>("/inventario")).find(
        (a) => a.id === this.route.snapshot.paramMap.get("id"),
      );
      if (!a) throw new FalloApi("El artículo solicitado no existe.", 404);
      return a;
    });
  }
  async estado(a: Articulo) {
    if (!confirm((a.activo ? "¿Desactivar " : "¿Reactivar ") + a.nombre + "?"))
      return;
    this.ocupado.set(true);
    this.error.set("");
    try {
      const { id, totalPiezas, ...cambios } = a;
      await this.api.pedir("/articulos/" + encodeURIComponent(id), "PUT", {
        ...cambios,
        activo: !a.activo,
      });
      await this.cargar();
    } catch (e) {
      this.error.set(mensaje(e));
    } finally {
      this.ocupado.set(false);
    }
  }
}
