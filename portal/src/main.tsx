import { createRoot } from 'react-dom/client';
import { BrowserRouter, Link, NavLink, Navigate, Outlet, Route, Routes, useNavigate } from 'react-router';
import { Catalogo, DetalleArticulo } from './catalogo/Catalogo';
import { DetalleReserva, Historial, Seleccion } from './reservas/Reservas';
import { ProveedorSeleccion, useSeleccion } from './reservas/seleccion';
import { Acceso } from './sesion/Acceso';
import { Protegida, ProveedorSesion, useSesion } from './sesion/sesion';
import './estilos.css';

function Layout() {
  const { sesion, aviso, salir } = useSesion();
  const { seleccion, limpiar } = useSeleccion();
  const navegar = useNavigate();
  return <>
    <header><div className="barra">
      <Link className="marca" to="/catalogo"><span aria-hidden="true">MA</span> Mesa Abierta</Link>
      <nav aria-label="Navegación principal">
        <NavLink to="/catalogo">Catálogo</NavLink>
        <NavLink to="/seleccion">Mi selección <span className="contador">{seleccion.lineas.length}</span></NavLink>
        <NavLink to="/mis-reservas">Mis reservas</NavLink>
        {sesion ? <button type="button" onClick={() => { salir(); limpiar(); navegar('/catalogo'); }}>Salir</button> : <NavLink to="/entrar">Entrar</NavLink>}
      </nav>
    </div></header>
    <main id="contenido">{aviso && <div role="alert" className="error">Tu sesión terminó. Vuelve a entrar para continuar.</div>}<Outlet /></main>
    <footer>Mesa Abierta <span>Renta de mobiliario para eventos</span></footer>
  </>;
}

createRoot(document.getElementById('root')!).render(
  <BrowserRouter><ProveedorSesion><ProveedorSeleccion><Routes>
    <Route element={<Layout />}>
      <Route index element={<Navigate to="/catalogo" replace />} />
      <Route path="catalogo" element={<Catalogo />} />
      <Route path="articulos/:id" element={<DetalleArticulo />} />
      <Route path="seleccion" element={<Seleccion />} />
      <Route path="entrar" element={<Acceso key="entrar" />} />
      <Route path="registro" element={<Acceso key="registro" registro />} />
      <Route element={<Protegida />}>
        <Route path="reserva/confirmar" element={<Seleccion key="confirmar" confirmar />} />
        <Route path="mis-reservas" element={<Historial />} />
        <Route path="mis-reservas/:id" element={<DetalleReserva />} />
      </Route>
      <Route path="*" element={<section className="panel"><h1>Página no encontrada</h1><p>Revisa la dirección o regresa al catálogo.</p><Link to="/catalogo">Volver al catálogo</Link></section>} />
    </Route>
  </Routes></ProveedorSeleccion></ProveedorSesion></BrowserRouter>,
);
