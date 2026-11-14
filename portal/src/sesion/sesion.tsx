import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router';
import { claveSesion, eventoSesion, type Sesion } from '../compartido/api';

const Contexto = createContext<{
  sesion: Sesion | null; aviso: boolean; guardar: (s: Sesion) => void; salir: () => void;
} | null>(null);

function restaurar(): Sesion | null {
  try {
    const s = JSON.parse(sessionStorage.getItem(claveSesion) ?? 'null') as Sesion | null;
    return s?.usuario?.rol === 'cliente' && s.token ? s : null;
  } catch { return null; }
}

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [sesion, set] = useState(restaurar);
  const [aviso, setAviso] = useState(false);
  useEffect(() => {
    const expirar = () => { set(null); setAviso(true); };
    window.addEventListener(eventoSesion, expirar);
    return () => window.removeEventListener(eventoSesion, expirar);
  }, []);
  function guardar(s: Sesion) {
    sessionStorage.setItem(claveSesion, JSON.stringify(s)); set(s); setAviso(false);
  }
  function salir() {
    sessionStorage.removeItem(claveSesion); set(null); setAviso(false);
  }
  return <Contexto value={{ sesion, aviso, guardar, salir }}>{children}</Contexto>;
}
export function useSesion() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error('Falta el proveedor de sesión.');
  return contexto;
}
export function Protegida() {
  const { sesion } = useSesion();
  const l = useLocation();
  return sesion ? <Outlet /> : <Navigate to="/entrar" replace state={{ desde: l.pathname + l.search + l.hash }} />;
}
