# Mapa del panel del Avance 4

- `/entrar`: inicio de sesión del personal; rechaza cuentas de cliente.
- `/resumen`: entregas del día, recolecciones pendientes, rentas cobradas del periodo, artículos más rentados y piezas fuera de servicio.
- `/catalogo`: listado por nombre, categoría y estado, con paginación local.
- `/catalogo/nuevo`: alta con fotografía, descripción, precios y existencias iniciales.
- `/catalogo/:id`: ficha del artículo, desactivación o reactivación y acceso al inventario.
- `/catalogo/:id/editar`: edición de datos, fotografías y precios conservando existencias.
- `/inventario`: listado de existencias.
- `/inventario/:id`: disponibilidad por fechas, ajuste con motivo, mantenimiento y bitácora.
- `/mantenimiento`: bloqueos por artículo y vigencia, incluidos daños y faltantes.
- `/mantenimiento/:id`: detalle y registro del último día fuera de servicio.
- `/reservas`: filtros de estado, cliente y fechas de entrega; búsqueda por folio y paginación local.
- `/reservas/nueva`: selección de cliente, fechas, artículos, cotización y confirmación.
- `/reservas/:id`: contacto, importes, entrega, recolección y daños, devolución de garantía y cancelación según el estado.
- `/calendario`: ocupación por día, salidas, retornos y disponibilidad por artículo; máximo 366 días.
- Cualquier dirección no reconocida muestra una página de no encontrado después de verificar el acceso.

Todas las pantallas salvo Entrar exigen sesión administrativa. Las peticiones llevan Bearer automáticamente; el servicio vuelve a comprobar la identidad y el rol. Los formularios advierten antes de descartar cambios. Cerrar sesión abandona el contenido protegido inmediatamente.
