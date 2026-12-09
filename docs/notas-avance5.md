# Notas del avance 5

Código: rama `feat-movil`, carpeta `movil`. Guía de instalación, generación del APK y configuración de conexión: [README móvil](../movil/README.md).

Direcciones actuales de la demostración:

| Pieza | Dirección |
| --- | --- |
| Servicio central | http://127.0.0.1:3001 |
| Servicio desde el teléfono en esta red | http://192.168.100.39:3001 |
| Portal del cliente | http://localhost:5174 |
| Panel administrativo | http://localhost:5173 |
| Vista web del móvil para desarrollo | http://localhost:5180 |

El puerto 3001 evita el conflicto con el backend del gimnasio. Las instrucciones históricas de los avances 2 a 4 mencionan el 3000; para esta ejecución usa la configuración anterior en las tres aplicaciones. Se utiliza la misma base MySQL y el mismo servicio del proyecto.

El APK local está en `entregables/avance5/Avance5_00000240694.apk`. No se versiona el binario: el README permite regenerarlo de forma exacta desde los archivos Android y el lockfile publicados. Es una compilación debug instalable para clase, no una firma de producción.

Cuenta del personal: `admin@example.test`, con la contraseña ya usada en el panel. El usuario de MySQL no sirve para entrar a la app. No publicar `.env`, contraseñas, llaves de firma ni datos privados de las aplicaciones.

Para las evidencias físicas: instalar y abrir la app, abrir una reserva, tomar una fotografía y guardarla con una nota; cerrar y volver a abrir la pantalla de evidencias. Luego desactivar el permiso de cámara desde Ajustes > Aplicaciones > Mesa Abierta en ruta > Permisos > Cámara, volver a la reserva y pulsar Tomar fotografía. Capturar el aviso y completar la tarea con una nota escrita. Guardar también una captura de la app instalada en la lista de aplicaciones.

Las fotos de prueba deben mostrar mobiliario u objetos de demostración, evitando datos personales ajenos. El permiso se solicita solo cuando se usa la cámara. Una captura del emulador o de Chrome no se describe como un teléfono real.

Video: [guion con tiempos y cambios de pantalla](guion-avance5.md). Duración prevista: nueve minutos y medio. El alumno graba el video y realiza la presentación final ante el grupo.
