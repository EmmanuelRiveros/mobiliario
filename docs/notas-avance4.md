# Notas del Avance 4

El panel está en `administracion/`, rama `feat-administracion`. Las instrucciones de instalación, los puertos, la URL pública de la API, los roles y las pruebas están en [administracion/README.md](../administracion/README.md).

Servicio: raíz del repositorio, `npm run build` y `npm start`, puerto 3000. Panel Angular: `administracion`, `npm ci` y `npm start`, puerto 5173. Portal React: `portal`, `npm ci` y `npm run dev`, puerto 5174. Los tres procesos se ejecutan de forma independiente.

La configuración pública del panel es `administracion/public/config.json`; los secretos de MySQL, JWT y contraseñas de siembra siguen únicamente en `.env` del servicio. No se cambia el dominio del Avance 1 ni las rutas del Avance 2. El portal del Avance 3 conserva su implementación.

Consultar el [mapa de pantallas](mapa-avance4.md), la [tabla de casos de uso](../administracion/README.md#pantallas-y-casos-de-uso) y el [guion del video](guion-avance4.md). Los reportes Word y PDF están en esta carpeta como archivos de entrega locales.
