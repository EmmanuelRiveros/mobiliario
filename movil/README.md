# Mesa Abierta en ruta

Aplicación Android para el personal de entrega y recolección de mobiliario. No sustituye el portal del cliente ni el panel del administrador. Usa la cámara para dejar evidencia del estado de las piezas asociada al folio; sin permiso o sin cámara permite una nota escrita.

## Iniciar el sistema

Requisitos: Node 22.18 o posterior, MySQL 8, JDK 21, Android SDK 36 y Android Studio. La aplicación Android mínima está definida en `android/variables.gradle`. El APK de demostración usa la firma debug local de Android; no es una publicación en Play Store.

Desde la raíz del repositorio:

```powershell
npm ci
Copy-Item .env.example .env
# Completar .env con la configuración local, sin publicarla.
npm run db:crear
npm run db:migrar
npm run db:sembrar
npm start
```

No reemplaces un `.env` existente ni vuelvas a sembrar si la instalación ya tiene datos. En esta computadora la base y las cuentas ya existen: basta iniciar MySQL80 y `npm start` desde la raíz.

Configuración actual de demostración: `HOST=0.0.0.0`, `PORT=3001`. El servicio es el mismo del avance 2. El puerto 3000 está ocupado por el backend del gimnasio. `CORS_ORIGINS` incluye los orígenes exactos del portal (`http://localhost:5174`), panel (`http://localhost:5173`), vista de desarrollo móvil (`http://localhost:5180`) y WebView (`https://localhost`).

En otras terminales:

```powershell
cd portal
npm ci
# .env.local: VITE_API_URL=http://127.0.0.1:3001
npm run dev
```

```powershell
cd administracion
npm ci
# public/config.json: {"apiUrl":"http://127.0.0.1:3001"}
npm start
```

## Construir el APK

Desde `movil`:

```powershell
npm ci
npm run android:sync
# JAVA_HOME debe apuntar a un JDK 21.
# android/local.properties: sdk.dir=E:/Android/Sdk (ajustar a tu equipo).
.\android\gradlew.bat -p android assembleDebug
```

Resultado: `android/app/build/outputs/apk/debug/app-debug.apk`. También se puede abrir el proyecto con `npm run android:abrir` y usar Build > Generate App Bundles or APKs > Generate APKs una vez terminada la sincronización. No se requiere crear otra llave para esta demostración debug.

Copia local de entrega: `entregables/avance5/Avance5_00000240694.apk`, fuera de Git. Los pasos anteriores generan el instalable desde el código publicado en `feat-movil`. Se excluyen `*.jks`, `*.keystore`, `*.apk`, `*.aab`, `local.properties`, carpetas de compilación y datos de la app. La llave debug vive en el perfil de Android del equipo; no se publica. Para distribución formal hace falta firma release custodiada y HTTPS.

## Conectar un teléfono

Instala el APK y abre **Mesa Abierta en ruta**. Teléfono y computadora deben compartir una red que permita comunicarse. La dirección inicial se empaqueta desde `public/config.json`, pero se puede cambiar en **Conexión** sin reconstruir el APK. En esta red: `http://192.168.100.39:3001`.

El teléfono no debe usar `localhost`: esa dirección apunta al teléfono, no a la computadora. Si cambia la IP, actualiza Conexión. Comprueba desde Chrome del teléfono que `http://IP-DE-LA-PC:3001/salud` responde. MySQL80 y el servicio deben seguir encendidos; si Windows bloquea el acceso, permite el puerto 3001 de entrada únicamente en la red privada de la demostración. No abras el puerto de MySQL al teléfono.

Con USB y depuración Android habilitada se puede usar `adb reverse tcp:3001 tcp:3001` y configurar `http://127.0.0.1:3001`. Esta alternativa no requiere que el teléfono acceda a la red local.

La app admite HTTP para la demostración local y declara `usesCleartextTraffic`; una distribución fuera de esta red requiere HTTPS y retirar ese permiso general. `CapacitorHttp` permite el transporte nativo manteniendo el mismo cliente y contratos HTTP.

## Cuenta y operación

Usa `admin@example.test` con la misma contraseña del panel, configurada mediante `SEED_ADMIN_PASSWORD`. La contraseña no forma parte del APK ni de estas notas. El rol disponible del dominio es `administrador`; no se inventó un rol repartidor que el servicio no autoriza. Una cuenta de cliente se rechaza en la app y la API devuelve 403 si intenta entregar o recoger.

1. En **Recorrido**, filtra por folio o dirección y elige una reserva.
2. Revisa cliente, contacto, domicilio y piezas.
3. En evidencia, elige el momento y pulsa **Tomar fotografía**. El permiso se solicita al pulsar ese botón, no al iniciar la app.
4. Si niegas el permiso, cancelas o no hay cámara disponible, lee el aviso y escribe una nota. La foto nunca es obligatoria para registrar la operación.
5. Guarda la evidencia local. Una evidencia necesita una nota de al menos cinco caracteres, con foto opcional.
6. Para una apartada, verifica renta y garantía y confirma entrega. Los importes son los que ya calculó el servidor; no se vuelven a calcular en móvil.
7. Para una entregada, cuenta buenas, dañadas y faltantes y confirma recolección. La interfaz valida la suma; el servicio valida de nuevo y decide cargos y bloqueos.
8. Recarga el panel y el portal del cliente para comprobar el nuevo estado del mismo folio.

El panel conserva las tareas de catálogo, existencias, mantenimiento, cancelaciones y devolución de garantía. La app móvil no decide descuentos ni sustituye esos procesos.

## Fotografías y privacidad

`CAMERA` se declara en el manifiesto; la característica de cámara es opcional (`required=false`). La captura está protegida por `try/catch`, comprueba y solicita el permiso en contexto y ofrece una nota cuando no puede obtener la foto. Las imágenes se reducen a 1280 píxeles y calidad 65. No se guardan en la galería pública.

Fotos y notas se guardan con Filesystem en `Directory.Data`, en el archivo privado de la aplicación `mesa-abierta-evidencias.json`. Se filtran por dirección del servicio, usuario y folio. Se pueden consultar sin señal mientras la sesión está abierta. Una nueva apertura exige iniciar sesión; no se ofrece una sesión persistente sin conexión. No hay una base de datos de negocio nueva, cola de operaciones ni sincronización automática.

La API del avance 2 no tiene endpoint de fotografías. Por eso las evidencias se identifican expresamente como **locales**, no aparecen en el portal o panel y no se presentan como acuse del servidor. Desinstalar la app o borrar sus datos elimina estas evidencias. Compartir copia abre el selector nativo y requiere que el usuario elija la aplicación destinataria; la app no envía nada por su cuenta. Borrar evidencia exige confirmación y solo borra el archivo local. Para producción harían falta retención, cifrado, autorización y almacenamiento central de adjuntos.

La sesión y el token están en memoria y se eliminan al cerrar sesión o expirar; no se guardan en Preferences ni en el archivo de evidencias. Una respuesta 401 vigente termina el acceso. Cambiar el servidor también cierra la sesión. Volver desde Conexión o guardar la misma dirección conserva la sesión; abrir otra sección o volver de la cámara no implica un nuevo inicio de sesión. La app Android usa una única WebView: no tiene la separación de sesiones por pestaña del navegador. Si Android termina el proceso o se vuelve a abrir completamente la app, se requiere acceso de nuevo, conforme al almacenamiento en memoria. Preferences solo guarda la dirección del servicio.

## Reutilización

`compartido/http.ts` contiene el transporte extraído de `portal/src/compartido/api.ts`: sobre `ok/datos/error`, Bearer, expiración por 401, mensajes HTTP y cancelación/tiempo de espera. Portal y móvil importan la misma implementación. El portal conserva sus casos de uso; móvil agrega únicamente las rutas de entrega y recolección que ya ofrecía el servicio. Los tipos se importan de `src/dominio/modelo.ts` y el dominio no se copia ni se modifica. Los cinco archivos del dominio siguen idénticos al avance 1.

Se mantienen botones grandes, acciones al pie, campos numéricos y dirección antes que el folio técnico. El CSS contempla `env(safe-area-inset-top)` y `env(safe-area-inset-bottom)` junto con el manejo de insets de SystemBars. Las operaciones necesitan conexión; los errores muestran reintento y no se presenta una captura local como operación aceptada.

## Verificación

Con servicio, panel, portal y vista de desarrollo móvil abiertos:

```powershell
# Desde movil
npm run dev
# En otra terminal de movil
npm test
```

Chrome debe estar instalado para Playwright. `tests/camara.mjs` ejecuta siete casos aislados con dobles del complemento; no sustituye la prueba de la cámara de un aparato real. Las credenciales se leen del `.env` de la raíz y no se imprimen. Las pruebas crean sus propios artículos y reservas, desactivan su artículo al terminar y conservan el historial de auditoría. No se deben ejecutar sobre producción.

`tests/ejecutar.mjs` comprueba autenticación, filtrado, captura alternativa, persistencia, entrega, recolección, permisos, estados y errores. Los escenarios 503, 401 de expiración y desconexión son simulaciones declaradas en la evidencia. La autorización 403, los cambios de estado, los importes y el acceso del cliente usan el servicio y MySQL reales. `tests/cruzado.mjs` abre las interfaces Angular y React y confirma que muestran devuelta la misma reserva.

Estas capturas de navegador son evidencia técnica de integración; no reemplazan las fotografías de un aparato real que pide la guía. La instalación y la denegación del permiso deben capturarse también en el teléfono del alumno.

Para revisar únicamente la sesión sin modificar reservas ni inventario, ejecuta `npm run test:sesion` desde `movil`, con la vista móvil y el servicio abiertos. Comprueba navegación, retorno de Conexión, conservación al guardar la misma dirección, cierre al cambiar de servicio, salida explícita, recarga y rechazo 401 simulado. Utiliza el navegador aislado y la API real; no sustituye la prueba del APK en Android ni captura fotografías.
