import type { Usuario } from "../../../src/dominio/modelo";
export type Sesion = {
  usuario: Usuario;
  token: string;
  expiraEnSegundos: number;
};
export type SesionGuardada = Sesion & { vence: number; servidor: string };
export const claveSesion = "mesa-abierta.sesion";
export const eventoSesion = "mesa-abierta:sesion-expirada";
export const servidor = () =>
  (import.meta.env.VITE_API_URL ?? "").trim().replace(/\/+$/, "");
export function restaurar(): SesionGuardada | null {
  try {
    const d = JSON.parse(localStorage.getItem(claveSesion) ?? "null");
    return d?.usuario?.rol === "cliente" &&
      typeof d.usuario.id === "string" &&
      typeof d.token === "string" &&
      !!d.token &&
      typeof d.vence === "number" &&
      Number.isFinite(d.vence) &&
      d.vence > Date.now() &&
      d.servidor === servidor()
      ? (d as SesionGuardada)
      : null;
  } catch {
    return null;
  }
}
export function guardarSesion(s: Sesion): SesionGuardada {
  if (s.usuario.rol !== "cliente")
    throw new Error("El portal requiere una cuenta de cliente.");
  const d = {
    ...s,
    vence: Date.now() + s.expiraEnSegundos * 1000,
    servidor: servidor(),
  };
  localStorage.setItem(claveSesion, JSON.stringify(d));
  sessionStorage.removeItem(claveSesion);
  return d;
}
export function borrarSesion(expirada = true) {
  localStorage.removeItem(claveSesion);
  sessionStorage.removeItem(claveSesion);
  window.dispatchEvent(new CustomEvent(eventoSesion, { detail: { expirada } }));
}
export function credencialGuardada(): string | null {
  const d = restaurar();
  if (d) return JSON.stringify(d);
  if (localStorage.getItem(claveSesion) !== null) borrarSesion();
  return null;
}
