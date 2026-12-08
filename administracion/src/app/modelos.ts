export type {
  Articulo,
  AjusteExistencia,
  Bloqueo,
  Reserva,
  Usuario,
  Cotizacion,
  Disponibilidad,
} from "../../../src/dominio/modelo";
export type Resumen = {
  entregasDelDia: string[];
  recoleccionesPendientes: string[];
  articulosMasRentados: {
    articuloId: string;
    nombre: string;
    piezas: number;
  }[];
  ingresoRentasCentavos: number;
  piezasFueraServicio: {
    articuloId: string;
    cantidad: number;
    motivo: string;
  }[];
};
export type DiaCalendario = {
  fecha: string;
  entregas: string[];
  recolecciones: string[];
  disponibilidad: import("./modelos").Disponibilidad[];
};
export const dinero = (n: number) =>
  new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format(
    n / 100,
  );
export const hoy = () =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Hermosillo" }).format(
    new Date(),
  );
export const centavos = (n: string) => Math.round(Number(n) * 100);
export const pesos = (n: number) => (n / 100).toFixed(2);
export const mensaje = (e: unknown) =>
  e instanceof Error ? e.message : "No se pudo completar la operación.";
export const rango = (desde: string, hasta: string) =>
  Boolean(desde && hasta && desde <= hasta);
