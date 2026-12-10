import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import {
  claveSesion,
  eventoSesion,
  restaurar,
  guardarSesion,
  borrarSesion,
  type Sesion,
  type SesionGuardada,
} from "./almacen";
const Contexto = createContext<{
  sesion: SesionGuardada | null;
  aviso: boolean;
  guardar: (s: Sesion) => void;
  salir: () => void;
} | null>(null);
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [sesion, set] = useState(restaurar);
  const [aviso, setAviso] = useState(false);
  useEffect(() => {
    const expirar = (e: Event) => {
      set(null);
      setAviso(
        (e as CustomEvent<{ expirada?: boolean }>).detail?.expirada ?? true,
      );
    };
    const sincronizar = (e: StorageEvent) => {
      if (
        e.storageArea !== localStorage ||
        (e.key !== claveSesion && e.key !== null)
      )
        return;
      const actual = restaurar();
      if (!actual) borrarSesion();
      else {
        set(actual);
        setAviso(false);
      }
    };
    window.addEventListener(eventoSesion, expirar);
    window.addEventListener("storage", sincronizar);
    sessionStorage.removeItem(claveSesion);
    set(restaurar());
    if (localStorage.getItem(claveSesion) !== null && !restaurar())
      borrarSesion();
    return () => {
      window.removeEventListener(eventoSesion, expirar);
      window.removeEventListener("storage", sincronizar);
    };
  }, []);
  useEffect(() => {
    if (!sesion) return;
    const id = setTimeout(
      () => {
        const actual = restaurar();
        if (
          actual &&
          (actual.token !== sesion.token || actual.vence !== sesion.vence)
        ) {
          set(actual);
          return;
        }
        borrarSesion();
      },
      Math.max(0, sesion.vence - Date.now()),
    );
    return () => clearTimeout(id);
  }, [sesion]);
  function guardar(s: Sesion) {
    set(guardarSesion(s));
    setAviso(false);
  }
  function salir() {
    borrarSesion(false);
  }
  return (
    <Contexto value={{ sesion, aviso, guardar, salir }}>{children}</Contexto>
  );
}
export function useSesion() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error("Falta el proveedor de sesión.");
  return contexto;
}
export function Protegida() {
  const { sesion } = useSesion();
  const l = useLocation();
  return sesion && sesion.vence > Date.now() ? (
    <Outlet key={sesion.usuario.id} />
  ) : (
    <Navigate
      to="/entrar"
      replace
      state={{ desde: l.pathname + l.search + l.hash }}
    />
  );
}
