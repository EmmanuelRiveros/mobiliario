import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnChanges,
  OnDestroy,
  inject,
  signal,
} from "@angular/core";
import {
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { RouterLink } from "@angular/router";
import { Subscription } from "rxjs";
import { Cambios, FalloApi } from "./api";
export type Campo = {
  nombre: string;
  etiqueta: string;
  tipo?: string;
  requerido?: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
  paso?: string;
  opciones?: { valor: string; texto: string }[];
  ayuda?: string;
};
export type Valores = Record<string, string>;
@Component({
  selector: "formulario",
  imports: [ReactiveFormsModule],
  template: ` <form [formGroup]="form" (ngSubmit)="enviar()" novalidate>
    <fieldset [disabled]="ocupado">
      <div class="campos">
        @for (c of campos; track c.nombre) {
          <label [for]="'f-' + c.nombre"
            ><span
              >{{ c.etiqueta }}
              @if (c.requerido !== false) {
                <span aria-hidden="true"> *</span>
              }
            </span>
            @if (c.tipo === "textarea") {
              <textarea
                [id]="'f-' + c.nombre"
                [formControlName]="c.nombre"
                [attr.maxlength]="c.maxLength ?? null"
                rows="3"
                [attr.aria-invalid]="!!error(c.nombre)"
                [attr.aria-describedby]="
                  'ayuda-' + c.nombre + ' error-' + c.nombre
                "
              ></textarea>
            } @else if (c.tipo === "select") {
              <select
                [id]="'f-' + c.nombre"
                [formControlName]="c.nombre"
                [attr.aria-invalid]="!!error(c.nombre)"
              >
                <option value="">Selecciona…</option>
                @for (o of c.opciones ?? []; track o.valor) {
                  <option [value]="o.valor">{{ o.texto }}</option>
                }
              </select>
            } @else {
              <input
                [id]="'f-' + c.nombre"
                [type]="c.tipo ?? 'text'"
                [formControlName]="c.nombre"
                [attr.min]="c.min ?? null"
                [attr.max]="c.max ?? null"
                [attr.step]="c.paso ?? '1'"
                [attr.maxlength]="c.maxLength ?? null"
                [attr.aria-invalid]="!!error(c.nombre)"
                [attr.aria-describedby]="
                  'ayuda-' + c.nombre + ' error-' + c.nombre
                "
                [autocomplete]="
                  c.tipo === 'password' ? 'current-password' : 'off'
                "
              />
            }
            @if (c.ayuda) {
              <small class="ayuda" [id]="'ayuda-' + c.nombre">{{
                c.ayuda
              }}</small>
            }
            @if (error(c.nombre); as e) {
              <small class="error-campo" [id]="'error-' + c.nombre">{{
                e
              }}</small>
            }
          </label>
        }
      </div>
      <button type="submit" [disabled]="ocupado">
        {{ ocupado ? "Procesando…" : boton }}
      </button>
    </fieldset>
  </form>`,
})
export class Formulario implements OnChanges, OnDestroy {
  @Input() campos: Campo[] = [];
  @Input() valores: Valores = {};
  @Input() boton = "Guardar";
  @Input() ocupado = false;
  @Input() seguirCambios = true;
  @Input() reglas: (v: Valores) => Valores = () => ({});
  @Output() guardar = new EventEmitter<Valores>();
  @Output() editar = new EventEmitter<void>();
  private cambios = inject(Cambios);
  private sub?: Subscription;
  form = new FormGroup<Record<string, FormControl<string>>>({});
  enviado = false;
  ngOnChanges(ch: any) {
    if (!ch.campos && !ch.valores) return;
    this.sub?.unsubscribe();
    const controles: Record<string, FormControl<string>> = {};
    for (const c of this.campos) {
      const v = [];
      if (c.requerido !== false) {
        v.push(Validators.required, Validators.pattern(/\S/));
      }
      if (c.min !== undefined) v.push(Validators.min(c.min));
      if (c.max !== undefined) v.push(Validators.max(c.max));
      if (c.maxLength) v.push(Validators.maxLength(c.maxLength));
      if (c.tipo === "number")
        v.push(
          Validators.pattern(c.paso === "0.01" ? /^\d+(\.\d{1,2})?$/ : /^\d+$/),
        );
      if (c.tipo === "email") v.push(Validators.email);
      controles[c.nombre] = new FormControl(this.valores[c.nombre] ?? "", {
        nonNullable: true,
        validators: v,
      });
    }
    this.form = new FormGroup(controles);
    this.enviado = false;
    this.sub = this.form.valueChanges.subscribe(() => {
      this.editar.emit();
      if (this.seguirCambios) this.cambios.pendientes.set(this.form.dirty);
    });
    if (this.seguirCambios) this.cambios.pendientes.set(false);
  }
  error(n: string) {
    const c = this.form.controls[n];
    if (!c || !(c.touched || this.enviado)) return "";
    const cruz = this.reglas(this.form.getRawValue())[n];
    if (cruz) return cruz;
    if (c.hasError("required")) return "Completa este campo.";
    if (c.hasError("email")) return "Escribe un correo válido.";
    if (c.hasError("min")) return "El valor es menor que el mínimo permitido.";
    if (c.hasError("max")) return "El valor supera el máximo permitido.";
    if (c.hasError("maxlength")) return "El texto es demasiado largo.";
    if (c.hasError("pattern"))
      return "Revisa el valor: usa texto válido o el formato numérico indicado.";
    return "";
  }
  enviar() {
    this.enviado = true;
    this.form.markAllAsTouched();
    if (
      this.form.invalid ||
      Object.keys(this.reglas(this.form.getRawValue())).length
    )
      return;
    this.guardar.emit(this.form.getRawValue());
  }
  limpiar() {
    this.form.markAsPristine();
    this.cambios.pendientes.set(false);
  }
  ngOnDestroy() {
    this.sub?.unsubscribe();
    if (this.seguirCambios) this.cambios.pendientes.set(false);
  }
}
@Component({
  selector: "estado",
  imports: [RouterLink],
  template: `@if (cargando) {
      <p role="status" class="estado">Cargando información…</p>
    } @else if (error) {
      <section class="estado error" role="alert">
        <h2>
          {{
            noEncontrado ? "No encontrado" : "No se pudo completar la consulta"
          }}
        </h2>
        <p>{{ error }}</p>
        @if (noEncontrado) {
          <a routerLink="/resumen">Volver al resumen</a>
        } @else {
          <button (click)="reintentar.emit()">Reintentar</button>
        }
      </section>
    } @else if (vacio) {
      <p class="estado">{{ textoVacio }}</p>
    } @else {
      <ng-content />
    }`,
})
export class Estado {
  @Input() cargando = false;
  @Input() error = "";
  @Input() vacio = false;
  @Input() noEncontrado = false;
  @Input() textoVacio = "No hay registros para estos filtros.";
  @Output() reintentar = new EventEmitter<void>();
}
@Component({
  selector: "paginador",
  template: `@if (total > tamano) {
    <nav class="paginador" aria-label="Páginas del listado">
      <button (click)="cambiar.emit(pagina - 1)" [disabled]="pagina <= 1">
        Anterior</button
      ><span
        >Página {{ pagina }} de {{ paginas() }} · {{ total }} registros</span
      ><button
        (click)="cambiar.emit(pagina + 1)"
        [disabled]="pagina >= paginas()"
      >
        Siguiente
      </button>
    </nav>
  }`,
})
export class Paginador {
  @Input() total = 0;
  @Input() pagina = 1;
  @Input() tamano = 10;
  @Output() cambiar = new EventEmitter<number>();
  paginas() {
    return Math.max(1, Math.ceil(this.total / this.tamano));
  }
}
export class Consulta<T> {
  readonly datos = signal<T | null>(null);
  readonly cargando = signal(false);
  readonly error = signal("");
  readonly noEncontrado = signal(false);
  private revision = 0;
  async cargar(f: () => Promise<T>) {
    const r = ++this.revision;
    this.cargando.set(true);
    this.error.set("");
    this.noEncontrado.set(false);
    try {
      const d = await f();
      if (r === this.revision) this.datos.set(d);
    } catch (e) {
      if (r === this.revision) {
        this.error.set(
          e instanceof Error
            ? e.message
            : "No se pudo consultar la información.",
        );
        this.noEncontrado.set(e instanceof FalloApi && e.estado === 404);
      }
    } finally {
      if (r === this.revision) this.cargando.set(false);
    }
  }
}
export const texto = (
  nombre: string,
  etiqueta: string,
  maxLength = 120,
): Campo => ({ nombre, etiqueta, maxLength });
export const numero = (nombre: string, etiqueta: string, min = 0): Campo => ({
  nombre,
  etiqueta,
  tipo: "number",
  min,
  max: Number.MAX_SAFE_INTEGER,
});
export const monto = (nombre: string, etiqueta: string, min = 0): Campo => ({
  ...numero(nombre, etiqueta, min),
  max: Math.floor(Number.MAX_SAFE_INTEGER / 100),
  paso: "0.01",
  ayuda: "Pesos MXN; hasta dos decimales.",
});
