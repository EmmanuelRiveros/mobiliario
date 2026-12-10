# Mesa Abierta Administración

Tercera aplicación independiente del proyecto de renta de mobiliario. Angular se ejecuta por separado del portal React del Avance 3 y ambos consumen el mismo servicio HTTP/MySQL del Avance 2. No se cambió el dominio ni se duplicaron sus reglas de disponibilidad, importes, daños o garantías.

## Arranque

En una copia nueva del proyecto:

```powershell
git clone --branch feat-administracion https://github.com/EmmanuelRiveros/mobiliario.git
cd mobiliario
```

Se verificó con Node 24.22.3, Angular 22.2.4, TypeScript 6.0.3 y MySQL 8. El servicio conserva sus dependencias y migraciones del avance 2.

1. Desde la raíz del repositorio, prepara `.env` según `.env.example`. Conserva las credenciales locales, inicia MySQL80 y comprueba que `CORS_ORIGINS` incluya exactamente `http://localhost:5173,http://localhost:5174`.
2. En una instalación nueva: `npm ci`, `npm run db:crear`, `npm run db:migrar` y `npm run db:sembrar`. En la base existente no se necesita volver a crear datos para abrir el panel.
3. Primera terminal, en la raíz:

```powershell
npm run build
npm start
```

4. Segunda terminal, panel:

```powershell
cd administracion
npm ci
npm start
```

Abrir http://localhost:5173. Ingresar con **admin@example.test** y la contraseña local `SEED_ADMIN_PASSWORD` de la siembra. No se incluye una contraseña en el código ni en este documento. `cliente@example.test` pertenece al portal y se rechaza en el panel.

5. Tercera terminal, para demostrar el cambio en el portal:

```powershell
cd portal
npm ci
npm run dev
```

El portal usa `VITE_API_URL` de su `.env.local`; debe apuntar al mismo servicio, normalmente `http://127.0.0.1:3000`. Abrir http://localhost:5174.

## Apuntar el panel al servicio

Editar `administracion/public/config.json`:

```json
{"apiUrl":"http://127.0.0.1:3000"}
```

Es configuración pública, sin credenciales. La app la lee al iniciar. Si cambia el host o puerto, actualizar también los orígenes CORS del servicio y la URL del portal. En producción la copia de `config.json` queda junto a `index.html`; el servidor del panel debe devolver ese index para rutas como `/reservas/:id`.

```powershell
cd administracion
npm run build
```

La compilación de producción queda en `dist/administracion/browser`. El panel no se sirve desde Fastify ni desde la aplicación React.

## Pantallas y casos de uso

| Caso de uso | Pantalla | Servicio |
| --- | --- | --- |
| Registrar artículo | Artículos → Registrar artículo | POST /articulos |
| Editar y desactivar catálogo | Ficha y edición del artículo | PUT /articulos/:id |
| Ajustar existencias con motivo | Inventario → artículo → Ajustar existencias | POST /articulos/:id/ajustes |
| Bloquear y resolver mantenimiento | Inventario → artículo; Fuera de servicio → bloqueo | POST /bloqueos; PATCH /bloqueos/:id |
| Ver calendario de ocupación | Calendario | GET /calendario |
| Consultar y filtrar reservas | Reservas y detalle | GET /reservas; GET /reservas/:id |
| Registrar entrega y cobros | Detalle de reserva → Registrar entrega | POST /reservas/:id/entrega |
| Registrar recolección y daños | Detalle de reserva → Registrar recolección y daños | POST /reservas/:id/recoleccion |
| Devolver garantía | Detalle de reserva → Devolver garantía | POST /reservas/:id/devoluciones-deposito |
| Cancelar una reserva | Detalle de reserva → Cancelar reserva | POST /reservas/:id/cancelacion |
| Ver resumen del negocio | Resumen | GET /resumen |
| Crear reserva administrativa | Reservas → Crear reserva | GET /usuarios; POST /cotizaciones; POST /reservas |

Mapa completo: [mapa-avance4.md](../docs/mapa-avance4.md) y [mapa SVG](../docs/mapa-avance4.svg).

## Roles y sesión

| Rol | Qué ve | Qué puede hacer |
| --- | --- | --- |
| Sin sesión | Entrar; los enlaces directos del panel redirigen aquí | Autenticarse; no consulta datos administrativos |
| Cliente | Mensaje de acceso no autorizado en Entrar; sin navegación del personal | Usar su portal independiente; la API rechaza recursos administrativos con 403 |
| Administrador | Resumen, artículos, inventario, fuera de servicio, reservas y calendario | Ejecutar las operaciones descritas en la tabla, según el estado y las reglas del servicio |

El guard verifica el perfil real con `/usuarios/me`. El interceptor agrega Authorization únicamente al origen configurado del servicio, y limpia la sesión cuando recibe 401 para la credencial vigente. También se controla el vencimiento temporal. Cerrar sesión borra la credencial y navega a Entrar; el contenido protegido se oculta inmediatamente. La sesión se comparte mediante localStorage entre pestañas y ventanas del mismo origen del panel, separada de la del portal. El evento storage sincroniza el inicio y el cierre de sesión. Se conserva el vencimiento original y se comprueba que la sesión corresponda al servicio configurado. Al cerrar sesión o recibir un 401 de la credencial vigente, las demás pestañas abandonan el contenido protegido. Tras actualizar desde la versión anterior, recarga el panel e inicia sesión una vez: se descarta la copia antigua de sessionStorage para evitar restaurarla después de cerrar sesión. La credencial puede sobrevivir al cierre del navegador hasta su vencimiento; cerrar sesión la elimina. El guard y los menús ayudan al usuario: la autorización efectiva sigue en el backend.

## Formularios y operación

Se muestran errores al lado de los campos y motivos de negocio devueltos por el servicio. Las operaciones definitivas requieren confirmación. `CanDeactivate` y el aviso al cerrar/recargar la pestaña previenen perder cambios. La salida voluntaria de sesión tiene prioridad y abandona la pantalla protegida.

Las existencias se ajustan con motivo, no desde la edición del catálogo. No se modifican arbitrariamente fechas o líneas de una reserva confirmada: las transiciones disponibles son las admitidas por el servicio. La cotización se invalida si se cambia el formulario. Los precios se capturan en pesos y se envían como centavos enteros.

Cada consulta muestra carga, datos, ausencia de resultados o error con reintento. Los identificadores inexistentes tienen una pantalla de no encontrado. Los listados usan filtros laborales y paginación local de diez registros; la API del Avance 2 devuelve listas completas y no se presenta esto como paginación del servidor.

La recolección conserva la regla del dominio: el día del retorno aún está ocupado; las piezas buenas se liberan al día siguiente y los daños/faltantes generan bloqueos. El importe liberable de garantía descuenta incidencias. El calendario usa días inclusivos. El resumen diferencia rentas cobradas del periodo y operativa del día de Hermosillo.

## Verificación reproducible

Con las tres aplicaciones encendidas, Chrome instalado y las cuentas de siembra disponibles en `.env` de la raíz:

```powershell
cd administracion
npm run test:e2e
```

Las pruebas usan las contraseñas de `.env` sin imprimirlas ni guardarlas en las evidencias. Crean un artículo y dos reservas de demostración, ejecutan el ciclo operativo y desactivan su artículo al finalizar. Conservan el historial y no eliminan datos anteriores. Usar una base de demostración para repetir el recorrido. Las capturas se escriben en `evidencias/avance4`; los resultados temporales y los identificadores de los casos propios están en `.tmp/avance4`.

El recorrido comprueba acceso sin sesión y con cliente, CRUD del catálogo reflejado en el portal, cambios sin guardar, 404, cotización y reserva, regla de existencias, entrega, recolección con daño, garantía exacta y duplicada, mantenimiento, cancelación, calendario, resumen, vacío, error/reintento, carga y 401. Las respuestas 503 y el retraso de red se simulan en el navegador exclusivamente para comprobar esos estados; las demás operaciones utilizan el servicio y MySQL reales.

Los resultados están en [verificacion.json](../evidencias/avance4/verificacion.json). También se verificaron las 33 pruebas existentes del dominio. Para grabar el entregable de 5 a 10 minutos, seguir el [guion del Avance 4](../docs/guion-avance4.md).

## Límites de esta entrega

Las fotografías son referencias URL o las ilustraciones de ejemplo del proyecto; no se incluye una plataforma de subida de archivos. Solo existen los dos roles del catálogo original, sin roles inventados. La instalación y pruebas son locales; un despliegue en Internet necesita su configuración de red y HTTPS. La grabación y la entrega del video corresponden al alumno.

## Referencias

- Catálogo del Proyecto 1 y guía Avance 4 proporcionados para la clase.
- https://angular.dev/guide/routing/route-guards
- https://angular.dev/guide/http/interceptors
- https://angular.dev/guide/forms/reactive-forms

La regresión de pestañas se ejecuta desde administracion con `npm run test:sesion`. Usa el panel y el servicio reales, sin crear ni modificar artículos o reservas.
