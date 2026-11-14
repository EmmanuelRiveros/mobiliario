import { useEffect, useState, type ReactNode } from 'react';
import { ErrorApi } from './api';

type Estado<T> = { tipo: 'carga' } | { tipo: 'datos'; datos: T } | { tipo: 'error'; error: Error };

export function useConsulta<T>(clave: string, solicitar: (signal: AbortSignal) => Promise<T>) {
  const [revision, setRevision] = useState(0);
  const [actual, setActual] = useState<{ clave: string; revision: number; estado: Estado<T> }>();
  useEffect(() => {
    const abortar = new AbortController();
    const guardar = (estado: Estado<T>) => {
      if (!abortar.signal.aborted) setActual({ clave, revision, estado });
    };
    solicitar(abortar.signal).then(datos => guardar({ tipo: 'datos', datos }), error => guardar({ tipo: 'error', error }));
    return () => abortar.abort();
    // La clave representa todos los parámetros de la consulta.
  }, [clave, revision]);
  const estado: Estado<T> = actual?.clave === clave && actual.revision === revision ? actual.estado : { tipo: 'carga' };
  return { estado, reintentar: () => setRevision(n => n + 1) };
}

export function Resultado<T>({ estado, reintentar, children }: {
  estado: Estado<T>; reintentar: () => void; children: (datos: T) => ReactNode;
}) {
  if (estado.tipo === 'carga') return <div className="estado" role="status"><span className="rueda" /> Cargando información…</div>;
  if (estado.tipo === 'error') return <div className="estado" role="alert">
    <h2>{estado.error instanceof ErrorApi && estado.error.estado === 404 ? 'No encontramos ese recurso' : 'No pudimos cargar la información'}</h2>
    <p>{estado.error.message}</p><button className="boton secundario" onClick={reintentar}>Reintentar</button>
  </div>;
  return children(estado.datos);
}
