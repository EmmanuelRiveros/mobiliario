import { createContext, useContext, useState, type ReactNode } from 'react';
import type { LineaSolicitud, Periodo } from '../../../src/dominio/modelo';

type Seleccion = { periodo: Periodo; lineas: LineaSolicitud[] };
const inicial = { periodo: { desde: '', hasta: '' }, lineas: [] } satisfies Seleccion;
const Contexto = createContext<{
  seleccion: Seleccion;
  fechas: (periodo: Periodo) => void;
  cantidad: (id: string, cantidad: number) => void;
  limpiar: () => void;
} | null>(null);

export function ProveedorSeleccion({ children }: { children: ReactNode }) {
  const [seleccion, set] = useState<Seleccion>(inicial);
  function fechas(periodo: Periodo) {
    set(s => s.periodo.desde === periodo.desde && s.periodo.hasta === periodo.hasta ? s : { periodo, lineas: [] });
  }
  function cantidad(articuloId: string, cantidad: number) {
    set(s => ({ ...s, lineas: [
      ...s.lineas.filter(x => x.articuloId !== articuloId),
      ...(cantidad ? [{ articuloId, cantidad }] : []),
    ] }));
  }
  return <Contexto value={{ seleccion, fechas, cantidad, limpiar: () => set(inicial) }}>{children}</Contexto>;
}
export function useSeleccion() {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error('Falta el proveedor de selección.');
  return contexto;
}
