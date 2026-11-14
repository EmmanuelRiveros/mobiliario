import { useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import type { Articulo, Periodo } from '../../../src/dominio/modelo';
import { api, type Filtros } from '../compartido/api';
import { Resultado, useConsulta } from '../compartido/consulta';
import { Campo, Foto, dinero, hoy, periodoValido } from '../compartido/ui';
import { useSeleccion } from '../reservas/seleccion';

function Fechas() {
  const { seleccion, fechas } = useSeleccion();
  const [p, set] = useState(seleccion.periodo);
  const [enviado, setEnviado] = useState(false);
  function aplicar(e: FormEvent) {
    e.preventDefault(); setEnviado(true);
    if (periodoValido(p)) fechas(p);
  }
  return <form className="fechas" onSubmit={aplicar} noValidate>
    <Campo texto="Fecha de entrega" error={enviado && (!p.desde || p.desde < hoy()) ? 'Elige hoy o una fecha posterior.' : undefined}>
      <input type="date" min={hoy()} value={p.desde} onChange={e => set({ ...p, desde: e.target.value })} />
    </Campo>
    <Campo texto="Fecha de recolección" error={enviado && (!p.hasta || p.hasta < p.desde) ? 'Elige una fecha igual o posterior a la entrega.' : undefined}>
      <input type="date" min={p.desde || hoy()} value={p.hasta} onChange={e => set({ ...p, hasta: e.target.value })} />
    </Campo>
    <button className="boton">Consultar disponibilidad</button>
    {seleccion.periodo.desde && <small className="rango">Fechas consultadas: {seleccion.periodo.desde} al {seleccion.periodo.hasta}</small>}
  </form>;
}

function Disponibles({ articulo, periodo }: { articulo: Articulo; periodo: Periodo }) {
  const { seleccion, cantidad } = useSeleccion();
  const [piezas, setPiezas] = useState('1');
  const [error, setError] = useState('');
  const consulta = useConsulta(JSON.stringify([articulo.id, periodo]), s => api.disponibilidad(articulo.id, periodo, s));
  const elegidas = seleccion.lineas.find(l => l.articuloId === articulo.id)?.cantidad ?? 0;
  return <Resultado {...consulta}>{d => {
    function agregar(e: FormEvent) {
      e.preventDefault();
      const n = Number(piezas);
      if (!Number.isInteger(n) || n < 1 || n > d.disponibles) {
        setError('Elige una cantidad entre 1 y ' + d.disponibles + '.'); return;
      }
      cantidad(articulo.id, n); setError('');
    }
    return <div className="pila">
      <p className="disponible">{d.disponibles ? d.disponibles + ' piezas disponibles' : 'Sin piezas disponibles para estas fechas'}</p>
      {d.disponibles > 0 && <form className="agregar" onSubmit={agregar} noValidate>
        <Campo texto="Cantidad" error={error}><input type="number" min={1} max={d.disponibles} value={piezas} onChange={e => { setPiezas(e.target.value); setError(''); }} /></Campo>
        <button className="boton secundario">{elegidas ? 'Actualizar' : 'Agregar'}</button>
      </form>}
      {elegidas > 0 && <p className="nota" role="status">{elegidas} en tu reserva · <Link to="/seleccion">Revisar selección</Link></p>}
    </div>;
  }}</Resultado>;
}

function ArticuloVista({ articulo, detalle = false }: { articulo: Articulo; detalle?: boolean }) {
  const { seleccion } = useSeleccion();
  return <article className={'articulo ' + (detalle ? 'articulo-detalle' : '')}>
    <Foto key={articulo.id} articulo={articulo} />
    <div className="articulo-info">
      <p className="etiqueta">{articulo.categoria}</p>
      {detalle ? <h1>{articulo.nombre}</h1> : <h2><Link to={'/articulos/' + encodeURIComponent(articulo.id)}>{articulo.nombre}</Link></h2>}
      <p>{articulo.descripcion}</p>
      <p><strong>{dinero(articulo.precioDiaCentavos)}</strong> <span className="nota">MXN por día · {articulo.totalPiezas} en inventario</span></p>
      {periodoValido(seleccion.periodo)
        ? <Disponibles articulo={articulo} periodo={seleccion.periodo} />
        : <p className="nota">Elige tus fechas para ver las piezas disponibles.</p>}
    </div>
  </article>;
}

function Filtro({ categorias }: { categorias: string[] }) {
  const [params, setParams] = useSearchParams();
  const [valores, set] = useState({ nombre: params.get('nombre') ?? '', categoria: params.get('categoria') ?? '', min: params.get('min') ?? '', max: params.get('max') ?? '' });
  const [error, setError] = useState('');
  function filtrar(e: FormEvent) {
    e.preventDefault();
    const precio = (x: string) => /^\d{1,10}(\.\d{1,2})?$/.test(x);
    if ((valores.min && !precio(valores.min)) || (valores.max && !precio(valores.max)) ||
        (valores.min && valores.max && Number(valores.min) > Number(valores.max))) {
      setError('Escribe un máximo válido, igual o mayor que el mínimo.'); return;
    }
    setError('');
    setParams(Object.fromEntries(Object.entries({ ...valores, nombre: valores.nombre.trim() }).filter(([,v]) => v)));
  }
  return <form className="filtros" onSubmit={filtrar} noValidate>
    <Campo texto="Buscar por nombre"><input value={valores.nombre} maxLength={120} placeholder="Sillas, mesas…" onChange={e => set({ ...valores, nombre: e.target.value })} /></Campo>
    <Campo texto="Categoría"><select value={valores.categoria} onChange={e => set({ ...valores, categoria: e.target.value })}><option value="">Todas</option>{categorias.map(c => <option key={c}>{c}</option>)}</select></Campo>
    <Campo texto="Precio mínimo (MXN)"><input type="number" min="0" step=".01" value={valores.min} onChange={e => set({ ...valores, min: e.target.value })} /></Campo>
    <Campo texto="Precio máximo (MXN)" error={error}><input type="number" min="0" step=".01" value={valores.max} onChange={e => set({ ...valores, max: e.target.value })} /></Campo>
    <button className="boton secundario">Filtrar</button>
    <button className="texto-boton" type="button" onClick={() => { set({ nombre: '', categoria: '', min: '', max: '' }); setError(''); setParams({}); }}>Limpiar</button>
  </form>;
}

function Estimado() {
  const { seleccion } = useSeleccion();
  const consulta = useConsulta(JSON.stringify(seleccion), signal => api.cotizar(seleccion, signal));
  return <section className="estimado" aria-label="Estimado de tu reserva">
    <Resultado {...consulta}>{c => <p>Estimado con garantía <strong>{dinero(c.totalInicialCentavos)} MXN</strong></p>}</Resultado>
    <Link to="/seleccion">Revisar selección</Link>
  </section>;
}

export function Catalogo() {
  const { seleccion } = useSeleccion();
  const [params] = useSearchParams();
  const filtros: Filtros = {};
  for (const k of ['nombre','categoria'] as const) { const v = params.get(k); if (v) filtros[k] = v; }
  for (const [k, p] of [['precioMinimoCentavos','min'],['precioMaximoCentavos','max']] as const) {
    const v = params.get(p); if (v && /^\d{1,10}(\.\d{1,2})?$/.test(v)) filtros[k] = String(Math.round(Number(v) * 100));
  }
  const general = useConsulta('catalogo', s => api.catalogo({}, s));
  const filtrado = useConsulta(JSON.stringify(filtros), s => Object.keys(filtros).length ? api.catalogo(filtros, s) : Promise.resolve([]));
  const consulta = Object.keys(filtros).length ? filtrado : general;
  const categorias = general.estado.tipo === 'datos' ? [...new Set(general.estado.datos.map(a => a.categoria))].sort() : [];
  return <>
    <section className="hero">
      <p className="etiqueta">Renta para eventos</p>
      <h1>Mobiliario para<br />reunir a todos.</h1>
      <p>Consulta las piezas libres para tu evento y arma tu reserva.</p>
      <Fechas />
    </section>
    <section className="catalogo"><h2>Explora el catálogo</h2>
      {seleccion.lineas.length > 0 && <Estimado />}
      <Filtro key={params.toString()} categorias={categorias} />
      <Resultado {...consulta}>{articulos => articulos.length
        ? <div className="rejilla">{articulos.map(a => <ArticuloVista key={a.id} articulo={a} />)}</div>
        : <div className="estado"><h2>No encontramos artículos</h2><p>Cambia o limpia los filtros para ver más opciones.</p></div>
      }</Resultado>
    </section>
  </>;
}

export function DetalleArticulo() {
  const { seleccion } = useSeleccion();
  const { id = '' } = useParams();
  const consulta = useConsulta(id, s => api.articulo(id, s));
  return <section className="pila">
    <Link to="/catalogo">← Volver al catálogo</Link>
    <Resultado {...consulta}>{a => <><Fechas />{seleccion.lineas.length > 0 && <Estimado />}<ArticuloVista key={a.id} articulo={a} detalle /></>}</Resultado>
  </section>;
}
