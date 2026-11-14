import { useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { Reserva } from '../../../src/dominio/modelo';
import { api } from '../compartido/api';
import { Resultado, useConsulta } from '../compartido/consulta';
import { Campo, Totales, dinero, mensaje, periodoValido } from '../compartido/ui';
import { useSeleccion } from './seleccion';

function Lineas({ datos }: { datos: Reserva['detalles'] }) {
  return <ul className="lineas">{datos.map(l => <li key={l.articuloId}>
    <span>{l.cantidad} × {l.nombre}</span><strong>{dinero(l.subtotalCentavos)}</strong>
  </li>)}</ul>;
}

export function Seleccion({ confirmar = false }: { confirmar?: boolean }) {
  const { seleccion, cantidad, limpiar } = useSeleccion();
  const [direccion, setDireccion] = useState('');
  const [campoError, setCampoError] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const navegar = useNavigate();
  const activa = Boolean(periodoValido(seleccion.periodo) && seleccion.lineas.length);
  const consulta = useConsulta(JSON.stringify(seleccion), signal =>
    activa ? api.cotizar(seleccion, signal) : Promise.resolve(null),
  );

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    setError('');
    if (direccion.trim().length < 5) { setCampoError('Escribe la dirección de entrega completa.'); return; }
    setOcupado(true);
    try {
      const r = await api.confirmar({ ...seleccion, direccionEntrega: direccion.trim() });
      limpiar();
      navegar('/mis-reservas/' + encodeURIComponent(r.id), { replace: true, state: { nueva: true } });
    } catch (e) { setError(mensaje(e)); } finally { setOcupado(false); }
  }

  return <section className="panel">
    <h1>{confirmar ? 'Confirma tu reserva' : 'Tu selección'}</h1>
    {!activa ? <div className="estado"><p>Selecciona tus fechas y agrega algún artículo para cotizar.</p><Link to="/catalogo">Ir al catálogo</Link></div>
    : <>
      <p>Entrega {seleccion.periodo.desde} · Recolección {seleccion.periodo.hasta}</p>
      {!confirmar && <ul className="lineas">{seleccion.lineas.map(l => <li key={l.articuloId}>
        <Link to={'/articulos/' + encodeURIComponent(l.articuloId)}>Editar artículo · {l.cantidad} piezas</Link>
        <button className="texto-boton" onClick={() => cantidad(l.articuloId, 0)}>Quitar</button>
      </li>)}</ul>}
      <Resultado {...consulta}>{c => c && <>
        <Lineas datos={c.detalles} /><Totales c={c} />
        {confirmar ? <form className="pila" noValidate onSubmit={enviar}>
          <Campo texto="Dirección de entrega" error={campoError}>
            <textarea autoComplete="street-address" maxLength={500} value={direccion} onChange={e => { setDireccion(e.target.value); setCampoError(''); }} />
          </Campo>
          {error && <p role="alert" className="error">{error} <Link to="/catalogo">Revisar disponibilidad</Link></p>}
          <button className="boton" disabled={ocupado}>{ocupado ? 'Apartando piezas…' : 'Confirmar reserva'}</button>
        </form> : <Link className="boton" to="/reserva/confirmar">Continuar a confirmación</Link>}
      </>}</Resultado>
      <p><Link to={confirmar ? '/seleccion' : '/catalogo'}>{confirmar ? 'Editar selección' : 'Seguir agregando artículos'}</Link></p>
    </>}
  </section>;
}

export function Historial() {
  const consulta = useConsulta('historial', api.reservas);
  return <section className="panel">
    <h1>Mis reservas</h1><p>Revisa tus próximas entregas y el historial de tus eventos.</p>
    <Resultado {...consulta}>{lista => lista.length ? <ul className="lineas historial">
      {lista.map(r => <li key={r.id}>
        <div><Link to={'/mis-reservas/' + encodeURIComponent(r.id)}>Reserva {r.id}</Link>
        <p>{r.periodo.desde} al {r.periodo.hasta}</p></div>
        <span className="etiqueta">{r.estado}</span>
      </li>)}
    </ul> : <div className="estado"><h2>Aún no tienes reservas</h2><p>Aquí aparecerán cuando apartes mobiliario.</p><Link to="/catalogo">Explorar catálogo</Link></div>}</Resultado>
  </section>;
}

function Cancelacion({ r, actualizar }: { r: Reserva; actualizar: () => void }) {
  const [motivo, set] = useState('');
  const [campo, setCampo] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);

  if (r.solicitudCancelacion) return <section className="estado aviso" role="status">
    <h2>{r.estado === 'cancelada' ? 'Cancelación aprobada' : 'Solicitud de cancelación registrada'}</h2>
    <p>{r.solicitudCancelacion.politica}</p>
  </section>;
  if (r.estado !== 'apartada') return null;
  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (ocupado) return;
    setError('');
    if (!motivo.trim()) { setCampo('Escribe el motivo de la cancelación.'); return; }
    setOcupado(true);
    try { await api.cancelar(r.id, motivo.trim()); actualizar(); }
    catch (e) { setError(mensaje(e)); } finally { setOcupado(false); }
  }
  return <form className="pila cancelacion" onSubmit={enviar} noValidate>
    <h2>Solicitar cancelación</h2>
    <p>La solicitud queda pendiente hasta que el negocio la revise.</p>
    <Campo texto="Motivo" error={campo}>
      <textarea maxLength={500} value={motivo} onChange={e => { set(e.target.value); setCampo(''); }} />
    </Campo>
    {error && <p role="alert" className="error">{error}</p>}
    <button className="boton secundario" disabled={ocupado}>{ocupado ? 'Enviando…' : 'Enviar solicitud'}</button>
  </form>;
}

export function DetalleReserva() {
  const { id = '' } = useParams();
  const consulta = useConsulta(id, signal => api.reserva(id, signal));
  return <section className="panel">
    <Link to="/mis-reservas">← Mis reservas</Link>
    <Resultado {...consulta}>{({ reserva: r }) => <>
      <p className="etiqueta">{r.estado}</p><h1>Reserva {r.id}</h1>
      <p>Entrega {r.periodo.desde} · Recolección {r.periodo.hasta}</p>
      <p><strong>Dirección de entrega</strong><br />{r.direccionEntrega}</p>
      <Lineas datos={r.detalles} /><Totales c={r} />
      <Cancelacion key={r.id} r={r} actualizar={consulta.reintentar} />
    </>}</Resultado>
  </section>;
}
