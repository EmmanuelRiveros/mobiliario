import { useState, type ReactNode } from 'react';
import type { Articulo, Cotizacion, Periodo } from '../../../src/dominio/modelo';

const pesos = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' });
export const dinero = (centavos: number) => pesos.format(centavos / 100);
export const hoy = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Hermosillo' }).format(new Date());
export const periodoValido = (p: Periodo) => p.desde && p.hasta && p.desde >= hoy() && p.hasta >= p.desde;
export const mensaje = (e: unknown) => e instanceof Error ? e.message : 'No se pudo completar la operación.';
export function Campo({ texto, error, children }: { texto: string; error?: string; children: ReactNode }) {
  return <label className="campo"><span>{texto}</span>{children}{error && <small className="campo-error">{error}</small>}</label>;
}
export function Foto({ articulo }: { articulo: Articulo }) {
  const [fallo, setFallo] = useState(false);
  const url = articulo.fotografias[0] ?? '';
  const local = /^docs\/imagenes\/(mesa|silla)\.svg$/.test(url) ? '/' + url : '';
  const remota = /^https?:\/\//i.test(url) ? url : '';
  return !fallo && (local || remota)
    ? <img className="foto" src={local || remota} alt={articulo.nombre} onError={() => setFallo(true)} />
    : <div className="foto sin-foto">Fotografía no disponible</div>;
}
export function Totales({ c }: { c: Cotizacion }) {
  return <dl className="totales">
    <div><dt>Días de renta</dt><dd>{c.dias}</dd></div>
    <div><dt>Renta</dt><dd>{dinero(c.rentaCentavos)}</dd></div>
    <div><dt>Garantía</dt><dd>{dinero(c.depositoCentavos)}</dd></div>
    <div><dt>Total con garantía</dt><dd>{dinero(c.totalInicialCentavos)} MXN</dd></div>
  </dl>;
}
