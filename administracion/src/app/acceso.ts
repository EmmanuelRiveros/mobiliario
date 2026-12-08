import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, signal } from "@angular/core";
import { Router, ActivatedRoute } from "@angular/router";
import { Sesion } from "./api";
import { Formulario, Campo, Valores } from "./ui";
import { mensaje } from "./modelos";
@Component({
  imports: [Formulario],
  template: `<section class="acceso">
    <p class="ceja">Mesa Abierta · Personal</p>
    <h1>Entrar a administración</h1>
    <p>Usa tu cuenta de administrador para gestionar el negocio.</p>
    @if (s.aviso()) {
      <p class="aviso" role="status">{{ s.aviso() }}</p>
    }
    @if (error()) {
      <p class="error" role="alert">{{ error() }}</p>
    }
    <formulario
      [campos]="campos"
      [seguirCambios]="false"
      [ocupado]="ocupado()"
      boton="Entrar"
      (guardar)="entrar($event)"
    />
    <p class="ayuda">
      Las cuentas de cliente ingresan desde el portal del cliente.
    </p>
  </section>`,
})
export class Acceso {
  readonly s = inject(Sesion);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  readonly error = signal("");
  readonly ocupado = signal(false);
  campos: Campo[] = [
    {
      nombre: "correo",
      etiqueta: "Correo electrónico",
      tipo: "email",
      maxLength: 254,
    },
    {
      nombre: "password",
      etiqueta: "Contraseña",
      tipo: "password",
      maxLength: 128,
    },
  ];
  async entrar(v: Valores) {
    this.error.set("");
    this.ocupado.set(true);
    try {
      await this.s.entrar(v["correo"].trim(), v["password"]);
      const volver = this.route.snapshot.queryParamMap.get("volver");
      await this.router.navigateByUrl(
        volver?.startsWith("/") &&
          !volver.startsWith("//") &&
          !volver.startsWith("/entrar")
          ? volver
          : "/resumen",
      );
    } catch (e) {
      this.error.set(
        e instanceof HttpErrorResponse
          ? (e.error?.error?.mensaje ??
              "No se pudo iniciar sesión. Revisa el correo, la contraseña y la conexión con el servicio.")
          : mensaje(e),
      );
    } finally {
      this.ocupado.set(false);
    }
  }
}
