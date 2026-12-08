import { Component, inject, OnInit, signal, ViewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink, Router, ActivatedRoute } from "@angular/router";
import { Api, Cambios } from "./api";
import {
  Reserva,
  Usuario,
  Articulo,
  Cotizacion,
  dinero,
  pesos,
  centavos,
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
  texto,
  numero,
  monto,
} from "./ui";
@Component({
  imports: [RouterLink, FormsModule, Estado, Paginador],
  template: `<div class="titulo">
      <div>
        <p class="ceja">Seguimiento de operación</p>
        <h1>Reservas</h1>
      </div>
      <a class="boton" routerLink="/reservas/nueva">Crear reserva</a>
    </div>
    <form class="filtros" (ngSubmit)="cargar()">
      <label
        >Estado<select name="estado" [(ngModel)]="estado">
          <option value="">Todos</option>
          <option value="apartada">Apartada</option>
          <option value="entregada">Entregada</option>
          <option value="devuelta">Devuelta</option>
          <option value="cancelada">Cancelada</option>
        </select></label
      ><label
        >Cliente<select name="cliente" [(ngModel)]="cliente">
          <option value="">Todos</option>
          @for (u of clientes; track u.id) {
            <option [value]="u.id">{{ u.nombre }} · {{ u.correo }}</option>
          }
        </select></label
      ><label
        >Entrega desde<input
          type="date"
          name="desde"
          [(ngModel)]="desde" /></label
      ><label
        >Entrega hasta<input
          type="date"
          name="hasta"
          [(ngModel)]="hasta" /></label
      ><button>Filtrar reservas</button>
    </form>
    <label class="buscar"
      >Buscar folio<input
        type="search"
        [(ngModel)]="buscar"
        (ngModelChange)="pagina = 1"
    /></label>
    @if (errorPeriodo) {
      <p class="error" role="alert">{{ errorPeriodo }}</p>
    }
    <estado
      [cargando]="c.cargando()"
      [error]="c.error()"
      [vacio]="filtrados.length === 0"
      (reintentar)="cargar()"
      ><div class="tabla">
        <table>
          <thead>
            <tr>
              <th>Reserva</th>
              <th>Cliente</th>
              <th>Entrega / recolección</th>
              <th>Estado</th>
              <th>Renta</th>
              <th>Solicitud</th>
            </tr>
          </thead>
          <tbody>
            @for (
              r of filtrados.slice((pagina - 1) * 10, pagina * 10);
              track r.id
            ) {
              <tr>
                <td>
                  <a [routerLink]="['/reservas', r.id]">{{ r.id }}</a>
                </td>
                <td>{{ nombre(r.clienteId) }}</td>
                <td>{{ r.periodo.desde }} / {{ r.periodo.hasta }}</td>
                <td>
                  <span class="etiqueta">{{ r.estado }}</span>
                </td>
                <td>{{ dinero(r.rentaCentavos) }}</td>
                <td>
                  {{
                    r.solicitudCancelacion && r.estado === "apartada"
                      ? "Cancelación solicitada"
                      : "—"
                  }}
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
export class Reservas implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  c = new Consulta<Reserva[]>();
  clientes: Usuario[] = [];
  estado = "";
  cliente = this.route.snapshot.queryParamMap.get("cliente") ?? "";
  desde = "";
  hasta = "";
  buscar = "";
  pagina = 1;
  errorPeriodo = "";
  dinero = dinero;
  get filtrados() {
    return (this.c.datos() ?? []).filter((r) =>
      r.id.toLowerCase().includes(this.buscar.toLowerCase()),
    );
  }
  nombre(id: string) {
    return this.clientes.find((c) => c.id === id)?.nombre ?? id;
  }
  ngOnInit() {
    void this.cargar();
  }
  async cargar() {
    this.errorPeriodo = "";
    if (this.desde && this.hasta && this.hasta < this.desde) {
      this.errorPeriodo =
        "La fecha final de entrega no puede ser anterior a la inicial.";
      return;
    }
    const q = new URLSearchParams();
    if (this.estado) q.set("estado", this.estado);
    if (this.cliente) q.set("clienteId", this.cliente);
    if (this.desde) q.set("entregaDesde", this.desde);
    if (this.hasta) q.set("entregaHasta", this.hasta);
    await this.c.cargar(async () => {
      const [r, u] = await Promise.all([
        this.api.pedir<Reserva[]>("/reservas?" + q),
        this.api.pedir<Usuario[]>("/usuarios"),
      ]);
      this.clientes = u.filter((u) => u.rol === "cliente");
      return r;
    });
    this.pagina = 1;
  }
}
@Component({
  imports: [RouterLink, Estado, Formulario],
  template: `<a routerLink="/reservas">← Reservas</a>
    <h1>Crear reserva para un cliente</h1>
    <p>
      Selecciona fechas y cantidades. Primero consulta la cotización del
      servicio y después confirma el apartado.
    </p>
    <estado
      [cargando]="c.cargando()"
      [error]="c.error()"
      [vacio]="c.datos()?.length === 0"
      textoVacio="No hay artículos activos. Registra o reactiva un artículo desde Catálogo."
      (reintentar)="cargar()"
    >
      @if (error()) {
        <p class="error" role="alert">{{ error() }}</p>
      }
      <formulario
        [campos]="campos()"
        [valores]="valores()"
        [reglas]="reglas"
        [ocupado]="ocupado()"
        boton="Consultar cotización"
        (editar)="cotizacion.set(null)"
        (guardar)="cotizar($event)"
      />
      @if (cotizacion(); as q) {
        <section class="panel">
          <h2>Revisar antes de confirmar</h2>
          <table>
            <thead>
              <tr>
                <th>Artículo</th>
                <th>Piezas</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              @for (d of q.detalles; track d.articuloId) {
                <tr>
                  <td>{{ d.nombre }}</td>
                  <td>{{ d.cantidad }}</td>
                  <td>{{ dinero(d.subtotalCentavos) }}</td>
                </tr>
              }
            </tbody>
          </table>
          <dl>
            <div>
              <dt>Días inclusivos</dt>
              <dd>{{ q.dias }}</dd>
            </div>
            <div>
              <dt>Renta</dt>
              <dd>{{ dinero(q.rentaCentavos) }}</dd>
            </div>
            <div>
              <dt>Garantía</dt>
              <dd>{{ dinero(q.depositoCentavos) }}</dd>
            </div>
            <div>
              <dt>Total con garantía</dt>
              <dd>{{ dinero(q.totalInicialCentavos) }}</dd>
            </div>
          </dl>
          <button [disabled]="ocupado()" (click)="confirmar()">
            Confirmar reserva
          </button>
        </section>
      }
    </estado>`,
})
export class ReservaNueva implements OnInit {
  private api = inject(Api);
  private router = inject(Router);
  @ViewChild(Formulario) form?: Formulario;
  c = new Consulta<Articulo[]>();
  campos = signal<Campo[]>([]);
  valores = signal<Valores>({});
  cotizacion = signal<Cotizacion | null>(null);
  error = signal("");
  ocupado = signal(false);
  dinero = dinero;
  solicitud: any = null;
  reglas = (v: Valores) => {
    const e: Valores = {};
    if (!rango(v["desde"], v["hasta"]))
      e["hasta"] = "La recolección no puede ser anterior a la entrega.";
    if (v["desde"] < hoy())
      e["desde"] = "La reserva no puede comenzar en el pasado.";
    if (!(this.c.datos() ?? []).some((_, i) => Number(v["cantidad" + i]) > 0))
      e["direccion"] = "Agrega al menos una pieza de un artículo.";
    return e;
  };
  ngOnInit() {
    void this.cargar();
  }
  async cargar() {
    await this.c.cargar(async () => {
      const [a, u] = await Promise.all([
        this.api.pedir<Articulo[]>("/inventario"),
        this.api.pedir<Usuario[]>("/usuarios"),
      ]);
      const activos = a.filter((a) => a.activo);
      this.campos.set([
        {
          nombre: "clienteId",
          etiqueta: "Cliente",
          tipo: "select",
          opciones: u
            .filter((x) => x.rol === "cliente")
            .map((x) => ({ valor: x.id, texto: x.nombre + " · " + x.correo })),
        },
        { nombre: "desde", etiqueta: "Fecha de entrega", tipo: "date" },
        { nombre: "hasta", etiqueta: "Fecha de recolección", tipo: "date" },
        {
          ...texto("direccion", "Dirección de entrega", 500),
          tipo: "textarea",
        },
        ...activos.map((a, i) => ({
          ...numero("cantidad" + i, "Piezas de " + a.nombre),
          ayuda: dinero(a.precioDiaCentavos) + " por día; 0 para no incluir.",
          requerido: false,
        })),
      ]);
      const valores: Valores = { desde: hoy(), hasta: hoy() };
      activos.forEach((_, i) => (valores["cantidad" + i] = "0"));
      this.valores.set(valores);
      return activos;
    });
  }
  async cotizar(v: Valores) {
    this.ocupado.set(true);
    this.error.set("");
    this.cotizacion.set(null);
    try {
      const lineas = (this.c.datos() ?? [])
        .map((a, i) => ({
          articuloId: a.id,
          cantidad: Number(v["cantidad" + i] || 0),
        }))
        .filter((x) => x.cantidad > 0);
      this.solicitud = {
        periodo: { desde: v["desde"], hasta: v["hasta"] },
        lineas,
        clienteId: v["clienteId"],
        direccionEntrega: v["direccion"].trim(),
      };
      this.cotizacion.set(
        await this.api.pedir<Cotizacion>("/cotizaciones", "POST", {
          periodo: this.solicitud.periodo,
          lineas,
        }),
      );
    } catch (e) {
      this.error.set(mensaje(e));
    } finally {
      this.ocupado.set(false);
    }
  }
  async confirmar() {
    if (
      !this.cotizacion() ||
      !confirm("¿Confirmar la reserva y apartar estas piezas para el cliente?")
    )
      return;
    this.ocupado.set(true);
    this.error.set("");
    try {
      const r = await this.api.pedir<Reserva>(
        "/reservas",
        "POST",
        this.solicitud,
      );
      this.form?.limpiar();
      await this.router.navigate(["/reservas", r.id]);
    } catch (e) {
      this.error.set(mensaje(e));
    } finally {
      this.ocupado.set(false);
    }
  }
}
@Component({
  imports: [RouterLink, Estado, Formulario],
  template: `<a routerLink="/reservas">← Reservas</a>
    <h1>Detalle de reserva</h1>
    <estado
      [cargando]="c.cargando()"
      [error]="c.error()"
      [noEncontrado]="c.noEncontrado()"
      (reintentar)="cargar()"
    >
      @if (c.datos(); as d) {
        <section class="panel">
          <div class="titulo">
            <h2>Reserva {{ d.reserva.id }}</h2>
            <span class="etiqueta">{{ d.reserva.estado }}</span>
          </div>
          <p>
            <strong>{{ d.cliente.nombre }}</strong> · {{ d.cliente.correo }} ·
            {{ d.cliente.telefono }}
          </p>
          <p>{{ d.reserva.direccionEntrega }}</p>
          <p>
            Entrega programada: {{ d.reserva.periodo.desde }} · Recolección:
            {{ d.reserva.periodo.hasta }} · {{ d.reserva.dias }} días
            inclusivos.
          </p>
          <table>
            <thead>
              <tr>
                <th>Artículo</th>
                <th>Piezas</th>
                <th>Precio diario</th>
                <th>Subtotal</th>
              </tr>
            </thead>
            <tbody>
              @for (a of d.reserva.detalles; track a.articuloId) {
                <tr>
                  <td>{{ a.nombre }}</td>
                  <td>{{ a.cantidad }}</td>
                  <td>{{ dinero(a.precioDiaCentavos) }}</td>
                  <td>{{ dinero(a.subtotalCentavos) }}</td>
                </tr>
              }
            </tbody>
          </table>
          <dl>
            <div>
              <dt>Renta / garantía</dt>
              <dd>
                {{ dinero(d.reserva.rentaCentavos) }} /
                {{ dinero(d.reserva.depositoCentavos) }}
              </dd>
            </div>
            <div>
              <dt>Total inicial</dt>
              <dd>{{ dinero(d.reserva.totalInicialCentavos) }}</dd>
            </div>
            <div>
              <dt>Entrega real</dt>
              <dd>{{ d.reserva.entregaReal ?? "No registrada" }}</dd>
            </div>
            <div>
              <dt>Recolección real</dt>
              <dd>{{ d.reserva.recoleccionReal ?? "No registrada" }}</dd>
            </div>
            <div>
              <dt>Renta / garantía cobradas</dt>
              <dd>
                {{ dinero(d.reserva.rentaCobradaCentavos) }} /
                {{ dinero(d.reserva.depositoCobradoCentavos) }}
              </dd>
            </div>
            <div>
              <dt>Cargos por incidencias</dt>
              <dd>{{ dinero(d.reserva.cargoIncidenciasCentavos) }}</dd>
            </div>
            <div>
              <dt>Saldo adicional por incidencias</dt>
              <dd>{{ dinero(d.reserva.saldoIncidenciasCentavos) }}</dd>
            </div>
            <div>
              <dt>Garantía devuelta</dt>
              <dd>
                {{ dinero(d.reserva.depositoDevueltoCentavos) }} ·
                {{
                  d.reserva.depositoDevueltoEn ?? "Sin devolución registrada"
                }}
              </dd>
            </div>
          </dl>
          @if (d.reserva.solicitudCancelacion) {
            <p class="aviso">
              Cancelación solicitada:
              {{ d.reserva.solicitudCancelacion.motivo }}.
              {{ d.reserva.solicitudCancelacion.politica }}
            </p>
          }
          @if (d.reserva.motivoCancelacion) {
            <p>Motivo de cancelación: {{ d.reserva.motivoCancelacion }}</p>
          }
          @if (d.reserva.recoleccion.length) {
            <h3>Resultado de la recolección</h3>
            <table>
              <thead>
                <tr>
                  <th>Artículo</th>
                  <th>Buenas</th>
                  <th>Dañadas</th>
                  <th>Faltantes</th>
                </tr>
              </thead>
              <tbody>
                @for (a of d.reserva.recoleccion; track a.articuloId) {
                  <tr>
                    <td>{{ nombre(a.articuloId) }}</td>
                    <td>{{ a.buenas }}</td>
                    <td>{{ a.danadas }}</td>
                    <td>{{ a.faltantes }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
        </section>
        <div class="acciones">
          @if (d.reserva.estado === "apartada") {
            <button (click)="elegir('entrega')">Registrar entrega</button
            ><button class="secundario" (click)="elegir('cancelacion')">
              Cancelar reserva
            </button>
          }
          @if (d.reserva.estado === "entregada") {
            <button (click)="elegir('recoleccion')">
              Registrar recolección y daños
            </button>
          }
          @if (
            (d.reserva.estado === "devuelta" ||
              d.reserva.estado === "cancelada") &&
            !d.reserva.depositoDevueltoEn
          ) {
            <button (click)="elegir('devoluciones-deposito')">
              Devolver garantía
            </button>
          }
        </div>
        @if (aviso()) {
          <p role="status" class="aviso">{{ aviso() }}</p>
        }
        @if (error()) {
          <p class="error" role="alert">{{ error() }}</p>
        }
        @if (accion()) {
          <section class="panel">
            <h2>{{ titulo() }}</h2>
            @if (accion() === "entrega") {
              <p>
                Confirma los cobros de renta y garantía. La fecha y hora de
                salida las registra el servicio al guardar.
              </p>
            }
            @if (accion() === "recoleccion") {
              <p>
                Por cada artículo, buenas + dañadas + faltantes debe coincidir
                con lo entregado. Las buenas se liberan al día siguiente y las
                incidencias quedan bloqueadas hasta su resolución.
              </p>
            }
            @if (accion() === "devoluciones-deposito") {
              <p>
                Importe liberable: {{ dinero(liberable()) }}. El servicio valida
                el importe exacto y evita devoluciones duplicadas.
              </p>
            }
            <formulario
              [campos]="campos()"
              [valores]="valores()"
              [reglas]="reglas"
              [ocupado]="ocupado()"
              [boton]="titulo()"
              (guardar)="operar($event)"
            />
          </section>
        }
      }
    </estado>`,
})
export class ReservaDetalle implements OnInit {
  private api = inject(Api);
  private route = inject(ActivatedRoute);
  private cambios = inject(Cambios);
  @ViewChild(Formulario) form?: Formulario;
  c = new Consulta<{ reserva: Reserva; cliente: Usuario }>();
  id = this.route.snapshot.paramMap.get("id")!;
  accion = signal("");
  campos = signal<Campo[]>([]);
  valores = signal<Valores>({});
  ocupado = signal(false);
  error = signal("");
  aviso = signal("");
  dinero = dinero;
  nombre(id: string) {
    return (
      this.c.datos()?.reserva.detalles.find((a) => a.articuloId === id)
        ?.nombre ?? id
    );
  }
  titulo() {
    return (
      (
        {
          entrega: "Confirmar entrega y cobros",
          cancelacion: "Confirmar cancelación",
          recoleccion: "Confirmar recolección",
          "devoluciones-deposito": "Registrar devolución de garantía",
        } as Record<string, string>
      )[this.accion()] ?? ""
    );
  }
  liberable() {
    const r = this.c.datos()!.reserva;
    return Math.max(0, r.depositoCobradoCentavos - r.cargoIncidenciasCentavos);
  }
  ngOnInit() {
    void this.cargar();
  }
  cargar() {
    return this.c.cargar(() =>
      this.api.pedir<{ reserva: Reserva; cliente: Usuario }>(
        "/reservas/" + encodeURIComponent(this.id),
      ),
    );
  }
  elegir(accion: string) {
    if (
      this.cambios.pendientes() &&
      !confirm("¿Descartar los cambios sin guardar de esta operación?")
    )
      return;
    const r = this.c.datos()!.reserva;
    this.accion.set(accion);
    this.error.set("");
    this.aviso.set("");
    if (accion === "entrega") {
      this.campos.set([
        monto("renta", "Renta cobrada"),
        monto("deposito", "Garantía cobrada"),
      ]);
      this.valores.set({
        renta: pesos(r.rentaCentavos),
        deposito: pesos(r.depositoCentavos),
      });
    } else if (accion === "cancelacion") {
      this.campos.set([
        { ...texto("motivo", "Motivo de cancelación", 500), tipo: "textarea" },
      ]);
      this.valores.set({ motivo: r.solicitudCancelacion?.motivo ?? "" });
    } else if (accion === "devoluciones-deposito") {
      this.campos.set([monto("monto", "Garantía a devolver")]);
      this.valores.set({ monto: pesos(this.liberable()) });
    } else {
      const campos: Campo[] = [],
        v: Valores = {};
      r.detalles.forEach((d, i) => {
        campos.push(
          numero("b" + i, d.nombre + " · Buenas"),
          numero("d" + i, d.nombre + " · Dañadas"),
          numero("f" + i, d.nombre + " · Faltantes"),
        );
        v["b" + i] = String(d.cantidad);
        v["d" + i] = "0";
        v["f" + i] = "0";
      });
      this.campos.set(campos);
      this.valores.set(v);
    }
  }
  reglas = (v: Valores) => {
    const e: Valores = {};
    if (this.accion() === "recoleccion")
      this.c.datos()!.reserva.detalles.forEach((d, i) => {
        if (
          Number(v["b" + i]) + Number(v["d" + i]) + Number(v["f" + i]) !==
          d.cantidad
        )
          e["f" + i] = "La suma debe ser " + d.cantidad + " piezas.";
      });
    return e;
  };
  async operar(v: Valores) {
    if (
      !confirm(
        "¿" +
          this.titulo() +
          "? Esta operación quedará registrada en el historial.",
      )
    )
      return;
    this.ocupado.set(true);
    this.error.set("");
    this.aviso.set("");
    try {
      const a = this.accion();
      let body: any;
      if (a === "entrega")
        body = {
          rentaCentavos: centavos(v["renta"]),
          depositoCentavos: centavos(v["deposito"]),
        };
      else if (a === "cancelacion") body = { motivo: v["motivo"].trim() };
      else if (a === "devoluciones-deposito")
        body = { montoCentavos: centavos(v["monto"]) };
      else
        body = {
          piezas: this.c.datos()!.reserva.detalles.map((d, i) => ({
            articuloId: d.articuloId,
            buenas: Number(v["b" + i]),
            danadas: Number(v["d" + i]),
            faltantes: Number(v["f" + i]),
          })),
        };
      const r = await this.api.pedir<any>(
        "/reservas/" + encodeURIComponent(this.id) + "/" + a,
        "POST",
        body,
      );
      this.form?.limpiar();
      this.accion.set("");
      await this.cargar();
      this.aviso.set(
        "Operación registrada correctamente." +
          (r.reservasAfectadas?.length
            ? " Atención: revisa las reservas con déficit " +
              r.reservasAfectadas.join(", ") +
              "."
            : ""),
      );
    } catch (e) {
      this.error.set(mensaje(e));
    } finally {
      this.ocupado.set(false);
    }
  }
}
