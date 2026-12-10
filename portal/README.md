# Mesa Abierta · Avance 3

Aplicación React independiente para clientes del servicio de mobiliario. Usa los tipos del dominio con importaciones de TypeScript. Conserva las fotografías de demostración del Avance 2.

## Ejecutar

1. En la raíz, configura `.env` según `.env.example` y el README del backend. Aplica migraciones y carga el catálogo de demostración con `npm run db:migrar` y `npm run db:sembrar` si la base todavía está vacía. Incluye `http://localhost:5174` en `CORS_ORIGINS`, con los demás orígenes que ya uses.
2. En la raíz, ejecuta `npm run build` y luego `npm start` para arrancar el servicio. Confirma el puerto en tu `.env`.
3. En otra terminal, abre `portal`, copia `.env.example` a `.env.local` y ajusta `VITE_API_URL` al origen real del backend. Por ejemplo, usa `http://127.0.0.1:3000` si el servicio escucha en 3000. Ejecuta `npm ci` y `npm run dev`. Abre [localhost:5174](http://localhost:5174).
4. Ejecuta `npm run build` desde `portal` para generar la versión de producción. El servidor que aloje el resultado debe devolver `index.html` para rutas del portal como `/articulos/:id`.

## Pantallas y servicio

| Caso de uso | Pantalla | Ruta del servicio |
| --- | --- | --- |
| Explorar por nombre, categoría y precio | /catalogo y /articulos/:id | GET /articulos, GET /articulos/:id |
| Consultar disponibilidad | Catálogo o detalle con fechas | GET /articulos/:id/disponibilidad |
| Armar la reserva | /seleccion y controles del catálogo | POST /cotizaciones |
| Confirmar | /reserva/confirmar | POST /reservas |
| Consultar reservas | /mis-reservas y /mis-reservas/:id | GET /reservas, GET /reservas/:id |
| Pedir cancelación | /mis-reservas/:id | POST /reservas/:id/solicitudes-cancelacion |
| Crear cuenta e iniciar sesión | /registro y /entrar | POST /usuarios, POST /sesiones |

`src/compartido/api.ts` resuelve la URL, el sobre del Avance 2, los errores y la credencial Bearer. La sesión dura lo que autoriza el servidor y se comparte mediante localStorage entre pestañas y ventanas del mismo origen. Se valida el rol cliente, el servidor configurado y el vencimiento absoluto, que no se extiende por abrir otra pestaña. El evento storage sincroniza la sesión; salir o expirar retira el acceso en todas las pestañas. Tras actualizar, se descarta la copia antigua por pestaña y se requiere un primer inicio de sesión. La credencial puede persistir al reiniciar el navegador hasta su vencimiento; Cerrar sesión la elimina. Si la API devuelve 401 al token vigente, la interfaz borra la sesión y avisa. El servidor aplica el acceso por rol y pertenencia. La selección queda disponible mientras se navega en la aplicación, incluido el regreso desde Entrar. Al cerrar sesión se limpia.

La cotización del backend aplica la garantía de 20 % y cuenta las fechas de forma inclusiva. La política de cancelación vigente es la del Avance 2, sin penalización antes de la entrega y con garantía cobrada al entregar. El portal muestra esa política al registrar la solicitud. No hay tramos de devolución por anticipación definidos en el servicio.

Para grabar la entrega, consulta el [guion con tiempos y pantallas](../docs/guion-avance3.md). Las capturas están en [evidencias del Avance 3](../evidencias/avance3).

## Prueba de sesión entre pestañas

Con el servicio, portal y panel abiertos, ejecuta `npm run test:portal --prefix administracion` desde la raíz. La prueba usa un navegador aislado, comprueba nuevas pestañas, recarga, cierre compartido, vencimiento y rechazo real de JWT alterado; también confirma que la sesión administrativa permanece independiente. Lee las credenciales del `.env` y no cambia reservas ni inventario. El caso de vencimiento local es simulado.
