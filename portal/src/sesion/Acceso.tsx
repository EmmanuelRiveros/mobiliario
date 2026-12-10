import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { api } from "../compartido/api";
import { Campo, mensaje } from "../compartido/ui";
import { useSesion } from "./sesion";

export function Acceso({ registro = false }: { registro?: boolean }) {
  const [datos, set] = useState({
    nombre: "",
    correo: "",
    telefono: "",
    password: "",
  });
  const [errores, setErrores] = useState<
    Partial<Record<keyof typeof datos, string>>
  >({});
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const { guardar, sesion } = useSesion();
  const navegar = useNavigate();
  const state = useLocation().state as { desde?: string } | null;
  const desde =
    state?.desde && /^\/(reserva|mis-reservas)(\/|\?|#|$)/.test(state.desde)
      ? state.desde
      : "/catalogo";
  function cambiar(campo: keyof typeof datos, valor: string) {
    set((d) => ({ ...d, [campo]: valor }));
    setErrores((e) => ({ ...e, [campo]: undefined }));
  }
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    setError("");
    const correo = datos.correo.trim();
    const v: typeof errores = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo))
      v.correo = "Escribe un correo válido.";
    if (registro && !datos.nombre.trim()) v.nombre = "Escribe tu nombre.";
    if (registro && !/^[\d()+ .-]{7,30}$/.test(datos.telefono.trim()))
      v.telefono = "Escribe un teléfono válido.";
    if (!datos.password || (registro && datos.password.length < 12))
      v.password = registro
        ? "Usa al menos 12 caracteres."
        : "Escribe tu contraseña.";
    setErrores(v);
    if (Object.keys(v).length) return;
    setOcupado(true);
    try {
      if (registro)
        await api.registrar({
          ...datos,
          correo,
          nombre: datos.nombre.trim(),
          telefono: datos.telefono.trim(),
        });
      const s = await api.entrar({ correo, password: datos.password });
      if (s.usuario.rol !== "cliente") {
        setError("Este portal es para cuentas de cliente.");
        return;
      }
      guardar(s);
      navegar(desde, { replace: true });
    } catch (e) {
      setError(mensaje(e));
    } finally {
      setOcupado(false);
    }
  }
  if (sesion) return <Navigate to={desde} replace />;
  return (
    <section className="panel estrecho">
      <h1>{registro ? "Crea tu cuenta" : "Entra a tu cuenta"}</h1>
      <p>
        {registro
          ? "Guarda tus reservas y consulta su estado."
          : "Consulta tus reservas o termina de apartar tu mobiliario."}
      </p>
      <form className="pila" noValidate onSubmit={enviar}>
        {registro && (
          <Campo texto="Nombre" error={errores.nombre}>
            <input
              autoComplete="name"
              maxLength={120}
              value={datos.nombre}
              onChange={(e) => cambiar("nombre", e.target.value)}
            />
          </Campo>
        )}
        <Campo texto="Correo" error={errores.correo}>
          <input
            type="email"
            autoComplete="email"
            maxLength={254}
            value={datos.correo}
            onChange={(e) => cambiar("correo", e.target.value)}
          />
        </Campo>
        {registro && (
          <Campo texto="Teléfono" error={errores.telefono}>
            <input
              type="tel"
              autoComplete="tel"
              maxLength={30}
              value={datos.telefono}
              onChange={(e) => cambiar("telefono", e.target.value)}
            />
          </Campo>
        )}
        <Campo texto="Contraseña" error={errores.password}>
          <input
            type="password"
            autoComplete={registro ? "new-password" : "current-password"}
            maxLength={128}
            value={datos.password}
            onChange={(e) => cambiar("password", e.target.value)}
          />
        </Campo>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="boton" disabled={ocupado}>
          {ocupado ? "Un momento…" : registro ? "Crear cuenta" : "Entrar"}
        </button>
      </form>
      <p>
        <Link to={registro ? "/entrar" : "/registro"} state={state}>
          {registro ? "Ya tengo cuenta" : "Crear una cuenta"}
        </Link>
      </p>
    </section>
  );
}
